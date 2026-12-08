"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { AgencyStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { notifyRoles } from "@/lib/notify";
import { TRIAL_DAYS, planLabel } from "@/lib/onboarding";
import type { ActionResult } from "@/components/client";

const verb: Record<AgencyStatus, string> = {
  ACCEPTED: "قبول",
  NEEDS_COMPLETION: "طلب استكمال من",
  REJECTED: "رفض",
  SUSPENDED: "إيقاف",
  UNDER_REVIEW: "إعادة للمراجعة",
  DRAFT: "إرجاع إلى مسودة",
};

const auditKey: Record<AgencyStatus, string> = {
  ACCEPTED: "agency.accept",
  NEEDS_COMPLETION: "agency.request_completion",
  REJECTED: "agency.reject",
  SUSPENDED: "agency.suspend",
  UNDER_REVIEW: "agency.review",
  DRAFT: "agency.draft",
};

async function apply(id: string, status: AgencyStatus, note: string | null, reactivate = false) {
  const admin = await requireAdmin();
  const agency = await prisma.agency.findUnique({ where: { id }, select: { nameAr: true } });
  if (!agency) return false;
  await prisma.agency.update({ where: { id }, data: { status, reviewNote: note, reviewedAt: new Date() } });
  // Tell the company owner; the note shows on their /apply status screen.
  const title: Partial<Record<AgencyStatus, string>> = {
    ACCEPTED: reactivate ? "أُعيد تفعيل حساب شركتك" : "قُبلت شركتك في شناشيل. إعلاناتك المعتمدة تظهر الآن في السوق",
    NEEDS_COMPLETION: "طلب فريق شناشيل استكمال بيانات شركتك",
    REJECTED: "لم يُقبل طلب انضمام شركتك",
  };
  if (title[status]) {
    await notifyRoles(id, ["AGENCY_OWNER"], { type: "SYSTEM", title: title[status]!, body: note ?? undefined, link: status === "ACCEPTED" ? "/app/listings" : "/apply", entityType: "agency", entityId: id });
  }
  await logAudit(
    admin.name,
    reactivate ? "agency.reactivate" : auditKey[status],
    `${reactivate ? "إعادة تفعيل" : verb[status]} «${agency.nameAr}»${note ? ` · ${note}` : ""}`,
    "Agency",
    id,
  );
  revalidatePath("/admin", "layout");
  return true;
}

/** Accept / reactivate: no note needed. */
export async function acceptAgency(form: FormData) {
  await requireAdmin();
  const id = String(form.get("id") ?? "");
  await apply(id, "ACCEPTED", null, form.get("reactivate") === "1");
}

const noteSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["NEEDS_COMPLETION", "REJECTED", "SUSPENDED"]),
  note: z.string().trim().min(3, "اكتب سبباً واضحاً (3 أحرف على الأقل)").max(1000),
});

/** Needs-completion / reject / suspend: a written reason is required. */
export async function reviewAgency(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = noteSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "بيانات غير صالحة" };
  const ok = await apply(parsed.data.id, parsed.data.status, parsed.data.note);
  return ok ? { ok: true, message: "تم الحفظ" } : { error: "الشركة غير موجودة" };
}

const PLANS = Object.keys(planLabel) as [string, ...string[]];

/** Billing is manual: the admin records the plan the company agreed to. */
export async function changePlan(form: FormData) {
  const admin = await requireAdmin();
  const parsed = z.object({ id: z.string().min(1), plan: z.enum(PLANS) }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return;
  const a = await prisma.agency.findUnique({ where: { id: parsed.data.id }, select: { nameAr: true, plan: true } });
  if (!a || a.plan === parsed.data.plan) return;
  await prisma.agency.update({ where: { id: parsed.data.id }, data: { plan: parsed.data.plan } });
  await logAudit(admin.name, "agency.plan", `خطة «${a.nameAr}»: ${planLabel[a.plan] ?? a.plan} ← ${planLabel[parsed.data.plan]}`, "Agency", parsed.data.id);
  revalidatePath("/admin", "layout");
}

/** +14 days from the later of today and the current trial end. */
export async function extendTrial(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const a = await prisma.agency.findUnique({ where: { id }, select: { nameAr: true, trialEndsAt: true } });
  if (!a) return;
  const from = Math.max(Date.now(), a.trialEndsAt?.getTime() ?? 0);
  const trialEndsAt = new Date(from + TRIAL_DAYS * 86_400_000);
  await prisma.agency.update({ where: { id }, data: { trialEndsAt } });
  await logAudit(admin.name, "agency.extend_trial", `تمديد تجربة «${a.nameAr}» حتى ${trialEndsAt.toISOString().slice(0, 10)}`, "Agency", id);
  revalidatePath("/admin", "layout");
}
