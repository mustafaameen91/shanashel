"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma, type Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAgency, MANAGERS } from "@/lib/session";
import { normalizePhone } from "@/lib/format";
import type { ActionResult } from "@/components/client";

const ASSIGNABLE = ["MANAGER", "ACCOUNTANT", "AGENT"] as const satisfies readonly Role[];

const addSchema = z.object({
  name: z.string().trim().min(3, "اكتب الاسم الكامل").max(80),
  phone: z.string().trim().min(1, "أدخل رقم الهاتف"),
  role: z.enum(ASSIGNABLE, { message: "اختر الدور" }),
});

export async function addMember(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(MANAGERS);
  const r = addSchema.safeParse(Object.fromEntries(form));
  if (!r.success) return { error: r.error.issues[0]?.message ?? "تحقق من الحقول" };
  const phone = normalizePhone(r.data.phone);
  if (!phone) return { error: "رقم الهاتف غير صحيح. اكتبه بصيغة 07XX XXX XXXX" };
  try {
    await prisma.user.create({ data: { name: r.data.name, phone, role: r.data.role, agencyId: user.agencyId } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      return { error: "هذا الرقم مسجَّل مسبقاً في شناشيل لحساب آخر. استخدم رقماً مختلفاً." };
    throw e;
  }
  revalidatePath("/app/team");
  return { ok: true, message: `أُضيف ${r.data.name}. يدخل برقم هاتفه عبر رمز التحقق.` };
}

/** Target must be in this agency, not the caller, and not the owner. */
async function editable(id: string) {
  const user = await requireAgency(MANAGERS);
  if (id === user.id) return null;
  return prisma.user.findFirst({ where: { id, agencyId: user.agencyId, role: { not: "AGENCY_OWNER" } } });
}

export async function changeRole(form: FormData) {
  const target = await editable(String(form.get("id")));
  const role = z.enum(ASSIGNABLE).safeParse(form.get("role"));
  if (!target || !role.success) return;
  await prisma.user.update({ where: { id: target.id }, data: { role: role.data } });
  revalidatePath("/app/team");
}

export async function toggleActive(form: FormData) {
  const target = await editable(String(form.get("id")));
  if (!target) return;
  await prisma.user.update({ where: { id: target.id }, data: { isActive: !target.isActive } });
  revalidatePath("/app/team");
}
