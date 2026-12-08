"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Listing, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAgency, CRM, type AgencyUser } from "@/lib/session";
import { normalizePhone } from "@/lib/format";
import { UploadError, removeFile, saveImage } from "@/lib/files";
import type { ActionResult } from "@/components/client";
import { MANUAL_STATUSES } from "./shared";

const numeric = (msg: string) => z.coerce.number({ message: msg }).int(msg);
const intField = (min: number, max: number) => numeric("أدخل عدد الغرف والحمامات كرقم").min(min).max(max);
const opt = (max: number) => z.string().trim().max(max, "النص أطول من المسموح").optional();
const MAX_IMAGES = 20;

const schema = z.object({
  titleAr: z.string().trim().min(5, "العنوان قصير جداً").max(120, "العنوان طويل جداً"),
  descriptionAr: z.string().trim().min(20, "اكتب وصفاً لا يقل عن ٢٠ حرفاً").max(5000, "الوصف طويل جداً"),
  propertyTypeAr: z.string().trim().min(1, "اختر نوع العقار"),
  purpose: z.enum(["SALE", "RENT"], { message: "اختر الغرض" }),
  priceAmount: numeric("السعر يجب أن يكون رقماً بدون فواصل عشرية").positive("أدخل السعر"),
  priceCurrency: z.enum(["IQD", "USD"]),
  bedrooms: intField(0, 50),
  bathrooms: intField(0, 50),
  areaSize: numeric("أدخل المساحة كرقم").min(10, "أدخل المساحة بالمتر المربع").max(1_000_000),
  districtAr: z.string().trim().min(1, "اختر المنطقة"),
  cityAr: z.string().trim().min(2, "اكتب المدينة").max(60),
  address: opt(300),
  status: z.enum(MANUAL_STATUSES),
  mandateType: z.enum(["", "EXCLUSIVE", "OPEN"]).optional(),
  commissionPct: z.union([z.literal(""), z.coerce.number({ message: "نسبة العمولة رقم" }).min(0, "نسبة العمولة بين 0 و 100").max(100, "نسبة العمولة بين 0 و 100")]).optional(),
  titleDeedNo: opt(80),
  ownerName: opt(80),
  ownerPhone: z.string().trim().optional(),
});

async function parse(form: FormData) {
  const raw = Object.fromEntries(form);
  // Strip thousands separators users type in the price.
  if (typeof raw.priceAmount === "string") raw.priceAmount = raw.priceAmount.replace(/[,\s٬]/g, "");
  const r = schema.safeParse(raw);
  if (!r.success) return { error: r.error.issues[0]?.message ?? "تحقق من الحقول" } as const;
  const d = r.data;
  let ownerPhone: string | null = null;
  if (d.ownerPhone) {
    ownerPhone = normalizePhone(d.ownerPhone);
    if (!ownerPhone) return { error: "رقم هاتف المالك غير صحيح (مثال: 0770 123 4567)" } as const;
  }
  const wanted = form.getAll("features").map(String);
  const features = wanted.length ? await prisma.feature.findMany({ where: { id: { in: wanted }, isActive: true }, select: { id: true } }) : [];
  return {
    data: {
      titleAr: d.titleAr, descriptionAr: d.descriptionAr, propertyTypeAr: d.propertyTypeAr, purpose: d.purpose,
      priceAmount: BigInt(d.priceAmount), priceCurrency: d.priceCurrency, bedrooms: d.bedrooms, bathrooms: d.bathrooms,
      areaSize: d.areaSize, districtAr: d.districtAr, cityAr: d.cityAr, address: d.address || null, status: d.status,
      mandateType: d.mandateType || null, commissionPct: d.commissionPct === "" || d.commissionPct == null ? null : d.commissionPct,
      titleDeedNo: d.titleDeedNo || null, ownerName: d.ownerName || null, ownerPhone,
    },
    features,
  } as const;
}

async function nextReference() {
  // shortcut: scans all codes; fine for thousands of listings, move to a counter table beyond that.
  const rows = await prisma.listing.findMany({ select: { referenceCode: true } });
  const max = rows.reduce((m, r) => Math.max(m, Number(r.referenceCode.replace(/\D/g, "")) || 0), 2399);
  return `SHN-${max + 1}`;
}

const own = (user: AgencyUser, id: string) => prisma.listing.findFirst({ where: { id, agencyId: user.agencyId } });
const refresh = (id?: string) => {
  revalidatePath("/app/listings");
  if (id) revalidatePath(`/app/listings/${id}`);
};
/** Any public-facing change sends the listing back to Shnasheel review before it shows again. */
const backToReview = { reviewState: "PENDING" as const, reviewNote: null };

export async function createListing(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(CRM);
  const p = await parse(form);
  if ("error" in p) return { error: p.error };
  const listing = await prisma.listing.create({
    data: {
      ...p.data, agencyId: user.agencyId, referenceCode: await nextReference(), reviewState: "PENDING", availabilityConfirmedAt: new Date(),
      features: { connect: p.features },
    },
  });
  refresh();
  redirect(`/app/listings/${listing.id}?saved=1`);
}

/** Fields whose change needs re-review (images are handled in the image actions). */
const SENSITIVE = ["titleAr", "descriptionAr", "priceAmount", "priceCurrency", "propertyTypeAr", "purpose", "districtAr", "cityAr"] as const;

export async function updateListing(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(CRM);
  const id = String(form.get("id"));
  const current = await own(user, id);
  if (!current) return { error: "الإعلان غير موجود" };
  if (current.status === "ARCHIVED") return { error: "استعد الإعلان من الأرشيف أولاً" };
  const p = await parse(form);
  if ("error" in p) return { error: p.error };
  const sensitive = SENSITIVE.some((k) => p.data[k] !== current[k]);
  const resubmit = sensitive || current.reviewState === "NEEDS_EDIT" || current.reviewState === "REJECTED";
  const priceChanged = p.data.priceAmount !== current.priceAmount || p.data.priceCurrency !== current.priceCurrency;
  await prisma.listing.update({
    where: { id },
    data: {
      ...p.data,
      features: { set: p.features },
      ...(resubmit ? backToReview : {}),
      ...(priceChanged ? { previousPrice: current.priceAmount, priceChangedAt: new Date() } : {}),
      // Putting an expired listing back on sale counts as confirming it is available.
      ...(current.status === "EXPIRED" || (p.data.status === "AVAILABLE" && current.status !== "AVAILABLE") ? { availabilityConfirmedAt: new Date() } : {}),
    },
  });
  refresh(id);
  return { ok: true, message: resubmit ? "تم الحفظ وأُرسل الإعلان لمراجعة شناشيل قبل نشر التعديل." : "تم حفظ التعديلات." };
}

export async function setListingStatus(form: FormData) {
  const user = await requireAgency(CRM);
  const status = z.enum(MANUAL_STATUSES).safeParse(form.get("status"));
  const l = await own(user, String(form.get("id")));
  if (!status.success || !l || l.status === "ARCHIVED" || l.status === status.data) return;
  await prisma.listing.update({
    where: { id: l.id },
    data: { status: status.data, ...(status.data === "AVAILABLE" ? { availabilityConfirmedAt: new Date() } : {}) },
  });
  refresh(l.id);
}

export async function confirmAvailability(form: FormData) {
  const user = await requireAgency(CRM);
  const l = await own(user, String(form.get("id")));
  if (!l || !["AVAILABLE", "RESERVED", "EXPIRED"].includes(l.status)) return;
  await prisma.listing.update({
    where: { id: l.id },
    data: { availabilityConfirmedAt: new Date(), ...(l.status === "EXPIRED" ? { status: "AVAILABLE" as const } : {}) },
  });
  refresh(l.id);
}

export async function archiveListing(form: FormData) {
  const user = await requireAgency(CRM);
  await prisma.listing.updateMany({ where: { id: String(form.get("id")), agencyId: user.agencyId }, data: { status: "ARCHIVED" } });
  refresh();
  redirect("/app/listings");
}

export async function restoreListing(form: FormData) {
  const user = await requireAgency(CRM);
  const id = String(form.get("id"));
  await prisma.listing.updateMany({ where: { id, agencyId: user.agencyId, status: "ARCHIVED" }, data: { status: "DRAFT" } });
  refresh(id);
}

// ── Images (one per request: keeps uploads under the server-action body limit) ──

/** Cover = first image; photoCount mirrors the gallery. */
async function syncGallery(listing: Listing, tx: Prisma.TransactionClient = prisma) {
  const imgs = await tx.listingImage.findMany({ where: { listingId: listing.id }, orderBy: { sort: "asc" } });
  await Promise.all(imgs.map((im, i) => (im.sort === i ? null : tx.listingImage.update({ where: { id: im.id }, data: { sort: i } }))));
  const cover = imgs[0]?.url ?? null;
  await tx.listing.update({
    where: { id: listing.id },
    data: { imageUrl: cover, photoCount: imgs.length, ...(cover !== listing.imageUrl || imgs.length !== listing.photoCount ? backToReview : {}) },
  });
}

export async function uploadListingImage(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(CRM);
  const l = await own(user, String(form.get("listingId")));
  if (!l || l.status === "ARCHIVED") return { error: "الإعلان غير موجود" };
  const count = await prisma.listingImage.count({ where: { listingId: l.id } });
  if (count >= MAX_IMAGES) return { error: `الحد الأقصى ${MAX_IMAGES} صورة للإعلان` };
  let url: string;
  try {
    url = await saveImage(form.get("file") as File, { visibility: "public", folder: "listings" });
  } catch (e) {
    return { error: e instanceof UploadError ? e.message : "تعذّر رفع الصورة" };
  }
  await prisma.$transaction(async (tx) => {
    // A legacy cover with no gallery rows becomes the first gallery image.
    if (count === 0 && l.imageUrl) await tx.listingImage.create({ data: { listingId: l.id, url: l.imageUrl, sort: 0 } });
    await tx.listingImage.create({ data: { listingId: l.id, url, sort: 1000 } });
    await syncGallery(l, tx);
  });
  refresh(l.id);
  return { ok: true, message: "أُضيفت الصورة. يعود الإعلان لمراجعة شناشيل." };
}

async function ownImage(user: AgencyUser, id: string) {
  return prisma.listingImage.findFirst({ where: { id, listing: { agencyId: user.agencyId } }, include: { listing: true } });
}

export async function deleteListingImage(form: FormData) {
  const user = await requireAgency(CRM);
  const img = await ownImage(user, String(form.get("id")));
  if (!img) return;
  await prisma.$transaction(async (tx) => {
    await tx.listingImage.delete({ where: { id: img.id } });
    await syncGallery(img.listing, tx);
  });
  await removeFile(img.url); // ignores non-upload URLs (demo images)
  refresh(img.listingId);
}

export async function moveListingImage(form: FormData) {
  const user = await requireAgency(CRM);
  const img = await ownImage(user, String(form.get("id")));
  const dir = String(form.get("dir")); // "up" (earlier), "down" (later), "cover"
  if (!img) return;
  const imgs = await prisma.listingImage.findMany({ where: { listingId: img.listingId }, orderBy: { sort: "asc" } });
  const i = imgs.findIndex((x) => x.id === img.id);
  const j = dir === "cover" ? 0 : dir === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= imgs.length || i === j) return;
  const [moved] = imgs.splice(i, 1);
  imgs.splice(j, 0, moved);
  await prisma.$transaction(async (tx) => {
    for (const [sort, x] of imgs.entries()) await tx.listingImage.update({ where: { id: x.id }, data: { sort } });
    await syncGallery(img.listing, tx);
  });
  refresh(img.listingId);
}
