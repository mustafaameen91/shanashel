"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAgency, MANAGERS } from "@/lib/session";
import type { ActionResult } from "@/components/client";

const fail = (e: z.ZodError) => ({ error: e.issues[0]?.message ?? "تحقق من الحقول" });
const isDup = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

// Company profile → settings/company/actions.ts (owner-only). Stages → settings/pipeline/actions.ts.
// ── Cash categories ────────────────────────────────────────────────────────

const catName = z.string().trim().min(2, "اسم التصنيف قصير").max(60, "اسم التصنيف طويل");

export async function addCategory(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(MANAGERS);
  const name = catName.safeParse(form.get("name"));
  const direction = z.enum(["IN", "OUT"]).safeParse(form.get("direction"));
  if (!name.success) return fail(name.error);
  if (!direction.success) return { error: "اختر نوع الحركة" };
  try {
    await prisma.cashCategory.create({ data: { agencyId: user.agencyId, direction: direction.data, name: name.data } });
  } catch (e) {
    if (isDup(e)) return { error: "يوجد تصنيف بهذا الاسم مسبقاً" };
    throw e;
  }
  revalidatePath("/app/settings", "layout");
  return { ok: true, message: `أُضيف «${name.data}»` };
}

export async function renameCategory(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(MANAGERS);
  const name = catName.safeParse(form.get("name"));
  if (!name.success) return fail(name.error);
  try {
    const res = await prisma.cashCategory.updateMany({ where: { id: String(form.get("id")), agencyId: user.agencyId }, data: { name: name.data } });
    if (!res.count) return { error: "التصنيف غير موجود" };
  } catch (e) {
    if (isDup(e)) return { error: "يوجد تصنيف بهذا الاسم مسبقاً" };
    throw e;
  }
  revalidatePath("/app/settings", "layout");
  return { ok: true, message: "حُفظ" };
}

export async function toggleCategory(form: FormData) {
  const user = await requireAgency(MANAGERS);
  const c = await prisma.cashCategory.findFirst({ where: { id: String(form.get("id")), agencyId: user.agencyId } });
  if (!c) return;
  await prisma.cashCategory.update({ where: { id: c.id }, data: { isActive: !c.isActive } });
  revalidatePath("/app/settings", "layout");
}
