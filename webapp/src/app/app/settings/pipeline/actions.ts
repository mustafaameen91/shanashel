"use server";
// Per-track stage CRUD. Entry / won / lost stages of each track are locked (rename + colour only).
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAgency, MANAGERS } from "@/lib/session";
import { stageToneKeys } from "@/lib/labels";
import type { ActionResult } from "@/components/client";

const stageSchema = z.object({
  name: z.string().trim().min(2, "اسم المرحلة قصير").max(40, "اسم المرحلة طويل"),
  color: z.enum(stageToneKeys as [string, ...string[]], { message: "اختر لوناً" }),
});
const trackSchema = z.enum(["SALE", "RENT"], { message: "اختر المسار" });
const locked = (s: { isDefault: boolean; isWon: boolean; isLost: boolean }) => s.isDefault || s.isWon || s.isLost;

function refresh() {
  revalidatePath("/app/settings", "layout");
  revalidatePath("/app/pipeline", "layout");
}

export async function saveStage(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(MANAGERS);
  const r = stageSchema.safeParse(Object.fromEntries(form));
  if (!r.success) return { error: r.error.issues[0].message };
  const res = await prisma.leadStage.updateMany({ where: { id: String(form.get("id")), agencyId: user.agencyId }, data: r.data });
  if (!res.count) return { error: "المرحلة غير موجودة" };
  refresh();
  return { ok: true, message: "حُفظت" };
}

export async function addStage(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(MANAGERS);
  const r = stageSchema.extend({ track: trackSchema }).safeParse(Object.fromEntries(form));
  if (!r.success) return { error: r.error.issues[0].message };
  const { track, ...data } = r.data;
  const where = { agencyId: user.agencyId, track };
  const stages = await prisma.leadStage.findMany({ where, orderBy: { sort: "asc" } });
  // New working stages go before the closing (won/lost) stages.
  const firstClosing = stages.find((s) => s.isWon || s.isLost);
  const sort = firstClosing ? firstClosing.sort : (stages.at(-1)?.sort ?? -1) + 1;
  await prisma.$transaction([
    prisma.leadStage.updateMany({ where: { ...where, sort: { gte: sort } }, data: { sort: { increment: 1 } } }),
    prisma.leadStage.create({ data: { ...data, ...where, sort } }),
  ]);
  refresh();
  return { ok: true, message: `أُضيفت مرحلة «${data.name}»` };
}

export async function moveStage(form: FormData) {
  const user = await requireAgency(MANAGERS);
  const me = await prisma.leadStage.findFirst({ where: { id: String(form.get("id")), agencyId: user.agencyId } });
  if (!me) return;
  const stages = await prisma.leadStage.findMany({ where: { agencyId: user.agencyId, track: me.track }, orderBy: { sort: "asc" } });
  const i = stages.findIndex((s) => s.id === me.id);
  const j = form.get("dir") === "up" ? i - 1 : i + 1;
  const a = stages[i], b = stages[j];
  // Only working stages reorder; entry and closing stages stay pinned.
  if (!a || !b || locked(a) || locked(b)) return;
  await prisma.$transaction([
    prisma.leadStage.update({ where: { id: a.id }, data: { sort: b.sort } }),
    prisma.leadStage.update({ where: { id: b.id }, data: { sort: a.sort } }),
  ]);
  refresh();
}

export async function deleteStage(form: FormData) {
  const user = await requireAgency(MANAGERS);
  const s = await prisma.leadStage.findFirst({
    where: { id: String(form.get("id")), agencyId: user.agencyId },
    include: { _count: { select: { leads: true } } },
  });
  if (!s || locked(s) || s._count.leads > 0) return;
  await prisma.leadStage.delete({ where: { id: s.id } });
  refresh();
}
