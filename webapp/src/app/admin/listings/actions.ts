"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { notifyRoles } from "@/lib/notify";
import type { ActionResult } from "@/components/client";

function refresh() {
  revalidatePath("/admin", "layout");
}

const findListing = (id: string) =>
  prisma.listing.findUnique({ where: { id }, select: { titleAr: true, referenceCode: true, agencyId: true, isFeatured: true, agency: { select: { status: true } } } });

function tellAgency(agencyId: string, id: string, title: string, body: string) {
  return notifyRoles(agencyId, ["AGENCY_OWNER", "MANAGER"], { type: "LISTING_REVIEWED", title, body, link: `/app/listings/${id}`, entityType: "listing", entityId: id });
}

export async function approveListing(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const l = await findListing(id);
  // Listings of agencies not yet accepted never go public (review-before-publish + onboarding rule).
  if (!l || l.agency.status !== "ACCEPTED") return;
  await prisma.listing.update({ where: { id }, data: { reviewState: "APPROVED", reviewNote: null } });
  await logAudit(admin.name, "listing.approve", `نشر الإعلان ${l.referenceCode}: ${l.titleAr}`, "Listing", id);
  await tellAgency(l.agencyId, id, "نُشر إعلانك على شناشيل", `${l.referenceCode}: ${l.titleAr}`);
  refresh();
}

export async function toggleFeatured(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const l = await findListing(id);
  if (!l) return;
  await prisma.listing.update({ where: { id }, data: { isFeatured: !l.isFeatured } });
  await logAudit(admin.name, l.isFeatured ? "listing.unfeature" : "listing.feature", `${l.isFeatured ? "إلغاء تمييز" : "تمييز"} الإعلان ${l.referenceCode}: ${l.titleAr}`, "Listing", id);
  refresh();
}

const schema = z.object({
  id: z.string().min(1),
  state: z.enum(["NEEDS_EDIT", "REJECTED"]),
  note: z.string().trim().min(3, "اكتب سبباً واضحاً (3 أحرف على الأقل)").max(1000),
});

export async function reviewListing(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "بيانات غير صالحة" };
  const { id, state, note } = parsed.data;
  const l = await findListing(id);
  if (!l) return { error: "الإعلان غير موجود" };
  await prisma.listing.update({ where: { id }, data: { reviewState: state, reviewNote: note } });
  await logAudit(
    admin.name,
    state === "REJECTED" ? "listing.reject" : "listing.needs_edit",
    `${state === "REJECTED" ? "رفض" : "طلب تعديل"} الإعلان ${l.referenceCode}: ${l.titleAr} · ${note}`,
    "Listing",
    id,
  );
  await tellAgency(l.agencyId, id, state === "REJECTED" ? "رُفض إعلانك" : "إعلانك يحتاج تعديل", `${l.referenceCode}: ${note}`);
  refresh();
  return { ok: true, message: "تم الحفظ" };
}
