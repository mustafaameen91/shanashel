"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { AgencyStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { UploadError, removeFile, saveDocument, saveImage } from "@/lib/files";
import { notify } from "@/lib/notify";
import { DOC_TYPES, TRIAL_DAYS, loadSampleData, parseCompanyProfile, setupAgencyDefaults } from "@/lib/onboarding";
import type { ActionResult } from "@/components/client";

const EDITABLE: AgencyStatus[] = ["DRAFT", "NEEDS_COMPLETION"];

/** The owner of an agency whose application is still in play. */
async function requireApplicant(statuses: AgencyStatus[] = EDITABLE) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.role !== "AGENCY_OWNER" || !user.agency || !user.agencyId) redirect("/app");
  if (!statuses.includes(user.agency.status)) return null;
  return { user, agency: user.agency, agencyId: user.agencyId };
}

const uploadMsg = (e: unknown) => (e instanceof UploadError ? e.message : "تعذّر رفع الملف، حاول مجدداً");

export async function saveApplication(_: ActionResult, form: FormData): Promise<ActionResult> {
  const ctx = await requireApplicant();
  if (!ctx) return { error: "لا يمكن تعديل الطلب في حالته الحالية" };
  const p = parseCompanyProfile(form);
  if ("error" in p) return { error: p.error };
  // Always keep what was typed (React resets the form after the action), then decide on submission.
  await prisma.agency.update({ where: { id: ctx.agencyId }, data: p.data });
  revalidatePath("/apply");
  if (form.get("intent") !== "submit") return { ok: true, message: "حُفظت المسودة" };
  if (!(await prisma.agencyDocument.count({ where: { agencyId: ctx.agencyId } }))) {
    return { error: "حُفظت البيانات. أرفق مستنداً واحداً على الأقل، مثل إجازة الشركة أو السجل التجاري، ثم أرسل الطلب" };
  }
  const first = ctx.agency.status === "DRAFT";
  await prisma.agency.update({
    where: { id: ctx.agencyId },
    data: {
      status: "UNDER_REVIEW",
      appliedAt: new Date(),
      // The trial starts with the first submission; a resubmission keeps the original end date.
      ...(first ? { plan: "trial", trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 86_400_000) } : {}),
    },
  });
  if (first) {
    await setupAgencyDefaults(ctx.agencyId);
    if (form.get("sample") === "on") await loadSampleData(ctx.agencyId, ctx.user.id);
  }
  const admins = await prisma.user.findMany({ where: { role: "ADMIN", isActive: true }, select: { id: true } });
  await notify(null, admins.map((a) => a.id), {
    type: "SYSTEM",
    title: first ? `طلب انضمام جديد: ${p.data.nameAr}` : `أعادت ${p.data.nameAr} إرسال طلبها`,
    link: `/admin/agencies/${ctx.agencyId}`,
    entityType: "agency",
    entityId: ctx.agencyId,
  });
  revalidatePath("/apply");
  redirect("/apply?sent=1");
}

const docSchema = z.enum(Object.keys(DOC_TYPES) as [keyof typeof DOC_TYPES, ...(keyof typeof DOC_TYPES)[]], { message: "اختر نوع المستند" });

export async function uploadDocument(_: ActionResult, form: FormData): Promise<ActionResult> {
  // Documents can still be added while under review (e.g. a missing page).
  const ctx = await requireApplicant([...EDITABLE, "UNDER_REVIEW"]);
  if (!ctx) return { error: "لا يمكن إضافة مستندات في حالة الطلب الحالية" };
  const type = docSchema.safeParse(form.get("type"));
  if (!type.success) return { error: type.error.issues[0]?.message };
  if ((await prisma.agencyDocument.count({ where: { agencyId: ctx.agencyId } })) >= 20) return { error: "وصلت إلى الحد الأقصى (20 مستنداً)" };
  try {
    const saved = await saveDocument(form.get("file") as File, { visibility: "private", agencyId: ctx.agencyId, folder: "documents" });
    await prisma.agencyDocument.create({ data: { agencyId: ctx.agencyId, type: type.data, url: saved.url } });
  } catch (e) {
    return { error: uploadMsg(e) };
  }
  revalidatePath("/apply");
  return { ok: true, message: "أُرفق المستند" };
}

export async function removeDocument(form: FormData) {
  const ctx = await requireApplicant();
  if (!ctx) return;
  const doc = await prisma.agencyDocument.findFirst({ where: { id: String(form.get("id")), agencyId: ctx.agencyId } });
  if (!doc) return;
  await prisma.agencyDocument.delete({ where: { id: doc.id } });
  await removeFile(doc.url);
  revalidatePath("/apply");
}

export async function uploadApplicationLogo(_: ActionResult, form: FormData): Promise<ActionResult> {
  const ctx = await requireApplicant();
  if (!ctx) return { error: "لا يمكن تعديل الطلب في حالته الحالية" };
  try {
    const url = await saveImage(form.get("file") as File, { visibility: "public", folder: "logos" }, 512);
    await prisma.agency.update({ where: { id: ctx.agencyId }, data: { logoUrl: url } });
    await removeFile(ctx.agency.logoUrl);
  } catch (e) {
    return { error: uploadMsg(e) };
  }
  revalidatePath("/apply");
  return { ok: true, message: "رُفع الشعار" };
}
