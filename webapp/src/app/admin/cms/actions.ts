"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { removeFile, saveImage, UploadError } from "@/lib/files";
import type { ActionResult } from "@/components/client";
import { LEGAL_SLUGS } from "./legal";


const bannerSchema = z.object({
  id: z.string().optional(),
  titleAr: z.string().trim().min(2, "اكتب عنوان البانر").max(120, "العنوان طويل جداً"),
  subtitleAr: z.string().trim().max(200, "العنوان الفرعي طويل جداً").optional(),
  linkType: z.enum(["none", "listing", "url"], { message: "اختر نوع الرابط" }),
  linkValue: z.string().trim().max(500).optional(),
  sortOrder: z.coerce.number({ message: "الترتيب رقم" }).int("الترتيب رقم صحيح").min(0).max(999),
});

export async function saveBanner(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const { image, ...rest } = Object.fromEntries(form);
  const r = bannerSchema.safeParse(rest);
  if (!r.success) return { error: r.error.issues[0]?.message ?? "تحقق من الحقول" };
  const d = r.data;

  let linkValue: string | null = null;
  if (d.linkType === "listing") {
    if (!d.linkValue) return { error: "أدخل رمز الإعلان (مثل SHN-2401)" };
    const l = await prisma.listing.findFirst({ where: { OR: [{ referenceCode: d.linkValue }, { id: d.linkValue }] }, select: { id: true } });
    if (!l) return { error: "لا يوجد إعلان بهذا الرمز" };
    linkValue = l.id;
  } else if (d.linkType === "url") {
    if (!d.linkValue || !/^https?:\/\/\S+$/.test(d.linkValue)) return { error: "الرابط يجب أن يبدأ بـ https://" };
    linkValue = d.linkValue;
  }

  const current = d.id ? await prisma.homeBanner.findUnique({ where: { id: d.id } }) : null;
  if (d.id && !current) return { error: "البانر غير موجود" };
  const file = image instanceof File && image.size > 0 ? image : null;
  if (!current && !file) return { error: "اختر صورة البانر" };

  let imageUrl = current?.imageUrl ?? "";
  if (file) {
    try {
      imageUrl = await saveImage(file, { visibility: "public", folder: "banners" }, 2000);
    } catch (e) {
      if (e instanceof UploadError) return { error: e.message };
      throw e;
    }
  }
  const data = { titleAr: d.titleAr, subtitleAr: d.subtitleAr || null, linkType: d.linkType, linkValue, sortOrder: d.sortOrder, imageUrl };
  const saved = current ? await prisma.homeBanner.update({ where: { id: current.id }, data }) : await prisma.homeBanner.create({ data });
  if (current && file) await removeFile(current.imageUrl);
  await logAudit(admin.name, current ? "cms.banner_update" : "cms.banner_create", `${current ? "تعديل" : "إضافة"} بانر: ${d.titleAr}`, "HomeBanner", saved.id);
  revalidatePath("/admin/cms");
  return { ok: true, message: "تم حفظ البانر" };
}

export async function toggleBanner(form: FormData) {
  const admin = await requireAdmin();
  const b = await prisma.homeBanner.findUnique({ where: { id: String(form.get("id") ?? "") } });
  if (!b) return;
  await prisma.homeBanner.update({ where: { id: b.id }, data: { isActive: !b.isActive } });
  await logAudit(admin.name, "cms.banner_toggle", `${b.isActive ? "إخفاء" : "إظهار"} بانر: ${b.titleAr}`, "HomeBanner", b.id);
  revalidatePath("/admin/cms");
}

export async function deleteBanner(form: FormData) {
  const admin = await requireAdmin();
  const b = await prisma.homeBanner.findUnique({ where: { id: String(form.get("id") ?? "") } });
  if (!b) return;
  await prisma.homeBanner.delete({ where: { id: b.id } });
  await removeFile(b.imageUrl);
  await logAudit(admin.name, "cms.banner_delete", `حذف بانر: ${b.titleAr}`, "HomeBanner", b.id);
  revalidatePath("/admin/cms");
}

const legalSchema = z.object({
  slug: z.enum(LEGAL_SLUGS),
  titleAr: z.string().trim().min(2, "اكتب عنوان الصفحة").max(120),
  bodyAr: z.string().trim().min(20, "النص قصير جداً").max(100_000, "النص طويل جداً"),
});

export async function saveLegal(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const r = legalSchema.safeParse(Object.fromEntries(form));
  if (!r.success) return { error: r.error.issues[0]?.message ?? "تحقق من الحقول" };
  const { slug, titleAr, bodyAr } = r.data;
  // Every save is a new version so the apps can ask users to re-accept changed terms.
  const doc = await prisma.legalDoc.upsert({
    where: { slug },
    create: { slug, titleAr, bodyAr },
    update: { titleAr, bodyAr, version: { increment: 1 } },
  });
  await logAudit(admin.name, "cms.legal_update", `تحديث «${titleAr}» إلى الإصدار ${doc.version}`, "LegalDoc", slug);
  revalidatePath("/admin/cms");
  return { ok: true, message: `حُفظ الإصدار ${doc.version}` };
}
