"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { FINANCE, requireAgency } from "@/lib/session";
import type { ActionResult } from "@/components/client";

const PERIOD = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "الشهر غير صالح");

export async function saveTarget(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(FINANCE);
  const parsed = z
    .object({
      userId: z.string().min(1),
      period: PERIOD,
      targetCount: z.coerce.number().int("رقم صحيح فقط").min(0, "الهدف لا يكون سالباً").max(10000, "الحد الأعلى 10000"),
    })
    .safeParse({ userId: form.get("userId"), period: form.get("period"), targetCount: form.get("targetCount") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "تحقق من القيمة" };
  const { userId, period, targetCount } = parsed.data;
  const person = await prisma.user.findFirst({ where: { id: userId, agencyId: user.agencyId }, select: { id: true } });
  if (!person) return { error: "الشخص غير موجود في الشركة" };
  await prisma.monthlyTarget.upsert({
    where: { userId_period: { userId, period } },
    create: { agencyId: user.agencyId, userId, period, targetCount },
    update: { targetCount },
  });
  revalidatePath("/app/targets");
  return { ok: true, message: "حُفظ" };
}

export async function clearTarget(form: FormData) {
  const user = await requireAgency(FINANCE);
  const period = PERIOD.safeParse(form.get("period"));
  if (!period.success) return;
  await prisma.monthlyTarget.deleteMany({ where: { agencyId: user.agencyId, userId: String(form.get("userId")), period: period.data } });
  revalidatePath("/app/targets");
}

/** Copy last month's targets onto this month, skipping people who already have one. */
export async function copyPreviousTargets(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(FINANCE);
  const to = PERIOD.safeParse(form.get("period"));
  if (!to.success) return { error: to.error.issues[0]?.message };
  const [y, m] = to.data.split("-").map(Number);
  const from = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  const [src, dst] = await Promise.all([
    prisma.monthlyTarget.findMany({ where: { agencyId: user.agencyId, period: from } }),
    prisma.monthlyTarget.findMany({ where: { agencyId: user.agencyId, period: to.data }, select: { userId: true } }),
  ]);
  if (!src.length) return { error: "لا أهداف مسجلة في الشهر السابق" };
  const have = new Set(dst.map((d) => d.userId));
  const rows = src.filter((s) => !have.has(s.userId));
  if (rows.length) {
    await prisma.monthlyTarget.createMany({ data: rows.map((r) => ({ agencyId: user.agencyId, userId: r.userId, period: to.data, targetCount: r.targetCount })), skipDuplicates: true });
  }
  revalidatePath("/app/targets");
  return { ok: true, message: rows.length ? `نُسخ ${rows.length} هدف من الشهر السابق` : "كل الأهداف موجودة مسبقاً" };
}
