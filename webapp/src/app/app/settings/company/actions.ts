"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAgency } from "@/lib/session";
import { UploadError, removeFile, saveImage } from "@/lib/files";
import { parseCompanyProfile } from "@/lib/onboarding";
import type { ActionResult } from "@/components/client";

// Company profile is owner-only (old Shnasheel rule); managers see it read-only.
const extra = z.object({
  defaultSlaMin: z.coerce.number({ message: "هدف وقت الرد رقم بالدقائق" }).int("هدف وقت الرد رقم صحيح").min(1, "أقل هدف دقيقة واحدة").max(1440, "أقصى هدف 1440 دقيقة (يوم)"),
  saleRefPrefix: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,6}$/, "بادئة رقم البيع: من 1 إلى 6 أحرف إنجليزية أو أرقام"),
});

export async function updateCompany(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(["AGENCY_OWNER"]);
  const p = parseCompanyProfile(form);
  if ("error" in p) return { error: p.error };
  const e = extra.safeParse(Object.fromEntries(form));
  if (!e.success) return { error: e.error.issues[0]?.message };
  await prisma.agency.update({ where: { id: user.agencyId }, data: { ...p.data, ...e.data } });
  revalidatePath("/app", "layout");
  return { ok: true, message: "تم حفظ بيانات الشركة" };
}

export async function uploadLogo(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(["AGENCY_OWNER"]);
  try {
    const url = await saveImage(form.get("file") as File, { visibility: "public", folder: "logos" }, 512);
    await prisma.agency.update({ where: { id: user.agencyId }, data: { logoUrl: url } });
    await removeFile(user.agency.logoUrl);
  } catch (err) {
    return { error: err instanceof UploadError ? err.message : "تعذّر رفع الشعار" };
  }
  revalidatePath("/app", "layout");
  return { ok: true, message: "رُفع الشعار" };
}

export async function removeLogo() {
  const user = await requireAgency(["AGENCY_OWNER"]);
  await prisma.agency.update({ where: { id: user.agencyId }, data: { logoUrl: null } });
  await removeFile(user.agency.logoUrl);
  revalidatePath("/app", "layout");
}
