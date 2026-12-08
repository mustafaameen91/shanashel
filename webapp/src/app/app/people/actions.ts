"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma, type Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAgency, FINANCE, MANAGERS, isManager } from "@/lib/session";
import { normalizePhone } from "@/lib/format";
import type { ActionResult } from "@/components/client";

// People = login staff AND commission-only recipients, in one list (Lintel users.ts).
// Owner/manager manage everyone (only the owner may grant AGENCY_OWNER);
// the accountant may add/edit recipients only (PARTNER / REFERRAL / EXTERNAL).
const ROLES = ["AGENCY_OWNER", "MANAGER", "ACCOUNTANT", "AGENT", "RENTAL_AGENT", "PARTNER", "REFERRAL", "EXTERNAL"] as const satisfies readonly Role[];
const RECIPIENT_ONLY: Role[] = ["PARTNER", "REFERRAL", "EXTERNAL"];
const LOGIN_ROLES: Role[] = ["AGENCY_OWNER", "MANAGER", "ACCOUNTANT", "AGENT", "RENTAL_AGENT"];

const schema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2, "اكتب الاسم").max(80, "الاسم طويل جداً"),
  role: z.enum(ROLES, { message: "اختر الدور" }),
  employmentType: z.enum(["EMPLOYEE", "FREELANCER"]).default("EMPLOYEE"),
  phone: z.string().trim().max(30).optional().default(""),
  isActive: z.literal("on").optional(),
});

export async function savePerson(_: ActionResult, form: FormData): Promise<ActionResult> {
  const actor = await requireAgency(FINANCE);
  const r = schema.safeParse(Object.fromEntries(form));
  if (!r.success) return { error: r.error.issues[0]?.message ?? "تحقق من الحقول" };
  const d = r.data;
  const accountant = actor.role === "ACCOUNTANT";

  if (accountant && !RECIPIENT_ONLY.includes(d.role)) return { error: "المحاسب يضيف الشركاء والمُحيلين والجهات الخارجية فقط" };
  const target = d.id ? await prisma.user.findFirst({ where: { id: d.id, agencyId: actor.agencyId } }) : null;
  if (d.id && !target) return { error: "الشخص غير موجود" };
  if (target && accountant && !RECIPIENT_ONLY.includes(target.role)) return { error: "لا يمكنك تعديل هذا الشخص" };
  if (d.role === "AGENCY_OWNER" && actor.role !== "AGENCY_OWNER" && target?.role !== "AGENCY_OWNER") return { error: "مالك الشركة فقط يمنح هذا الدور" };
  if (target?.role === "AGENCY_OWNER" && actor.role !== "AGENCY_OWNER") return { error: "لا يمكن تعديل مالك الشركة" };

  const self = target?.id === actor.id;
  const role = self ? actor.role : d.role; // never change your own role (no lock-out)
  const isActive = self ? true : d.isActive === "on" || !target; // new people start active
  const canLogin = LOGIN_ROLES.includes(role);

  let phone: string | null = null;
  if (d.phone) {
    phone = normalizePhone(d.phone);
    if (!phone) return { error: "رقم الهاتف غير صحيح. اكتبه بصيغة 07XX XXX XXXX" };
  } else if (canLogin) {
    return { error: "رقم الهاتف مطلوب لمن يسجّل الدخول" };
  }

  const data = { name: d.name, role, employmentType: d.employmentType, phone, canLogin, isActive };
  const existing = phone ? await prisma.user.findUnique({ where: { phone } }) : null;
  if (existing && existing.id !== target?.id) {
    if (existing.agencyId === actor.agencyId) return { error: `هذا الرقم مسجَّل مسبقاً لـ ${existing.name} في فريقك` };
    if (existing.agencyId || existing.role !== "SEEKER") return { error: "هذا الرقم يعود لحساب في شركة أخرى. استخدم رقماً مختلفاً" };
    if (target) return { error: "هذا الرقم مسجَّل لحساب باحث في شناشيل. أضفه كشخص جديد بدلاً من تعديل هذا السجل" };
    // A marketplace seeker with this phone: attach the existing account to the agency.
    await prisma.user.update({ where: { id: existing.id }, data: { ...data, agencyId: actor.agencyId } });
    revalidatePath("/app/people");
    return { ok: true, message: `رُبط حساب ${d.name} الموجود في شناشيل بالشركة. يدخل برقم هاتفه.` };
  }

  try {
    if (target) await prisma.user.update({ where: { id: target.id }, data });
    else await prisma.user.create({ data: { ...data, agencyId: actor.agencyId } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { error: "هذا الرقم مسجَّل لحساب آخر" };
    throw e;
  }
  revalidatePath("/app/people");
  if (target) revalidatePath(`/app/people/${target.id}`);
  return { ok: true, message: target ? "حُفظت التغييرات" : canLogin ? `أُضيف ${d.name}. يدخل برقم هاتفه عبر رمز التحقق.` : `أُضيف ${d.name} كمستفيد من العمولات دون دخول.` };
}

/** Target must be in this agency, not the caller, and not the owner. */
async function manageable(id: string) {
  const actor = await requireAgency(MANAGERS);
  if (id === actor.id) return { actor, target: null };
  const target = await prisma.user.findFirst({ where: { id, agencyId: actor.agencyId, role: { not: "AGENCY_OWNER" } } });
  return { actor, target };
}

export async function toggleActive(form: FormData) {
  const { target } = await manageable(String(form.get("id")));
  if (!target) return;
  await prisma.user.update({ where: { id: target.id }, data: { isActive: !target.isActive } });
  revalidatePath("/app/people");
  revalidatePath(`/app/people/${target.id}`);
}

/**
 * Remove from the agency (old Shnasheel): the account is unlinked and becomes a SEEKER.
 * Their open leads go back to unassigned; sales, splits and history keep their name.
 */
export async function removeFromAgency(form: FormData) {
  const { actor, target } = await manageable(String(form.get("id")));
  if (!target || !isManager(actor.role)) return;
  await prisma.$transaction([
    prisma.lead.updateMany({ where: { agencyId: actor.agencyId, agentId: target.id, closedAt: null, stage: { isWon: false, isLost: false } }, data: { agentId: null, slaDueAt: null } }),
    prisma.user.update({ where: { id: target.id }, data: { agencyId: null, role: "SEEKER", canLogin: true, isActive: true } }),
  ]);
  revalidatePath("/app/people");
  redirect("/app/people");
}
