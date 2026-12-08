"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { FINANCE, MANAGERS, requireAgency } from "@/lib/session";
import { normalizePhone } from "@/lib/format";
import type { ActionResult } from "@/components/client";

function revalidateDevs() {
  revalidatePath("/app/developers", "layout");
  revalidatePath("/app/projects", "layout");
}

/** Create or edit a developer of the caller's agency. */
export async function saveDeveloper(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(FINANCE);
  const parsed = z
    .object({
      name: z.string().trim().min(2, "اكتب اسم المطوّر").max(120),
      phone: z.string().trim().optional(),
      isActive: z.boolean(),
    })
    .safeParse({ name: form.get("name"), phone: String(form.get("phone") ?? "").trim() || undefined, isActive: form.get("isActive") !== "0" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "تحقق من الحقول" };
  const phone = parsed.data.phone ? normalizePhone(parsed.data.phone) : null;
  if (parsed.data.phone && !phone) return { error: "رقم الهاتف غير صالح" };
  const data = { name: parsed.data.name, phone, isActive: parsed.data.isActive };
  const id = String(form.get("id") ?? "");
  if (id) {
    const r = await prisma.developer.updateMany({ where: { id, agencyId: user.agencyId }, data });
    if (!r.count) return { error: "المطوّر غير موجود" };
  } else {
    await prisma.developer.create({ data: { ...data, agencyId: user.agencyId } });
  }
  revalidateDevs();
  return { ok: true, message: id ? "تم حفظ المطوّر" : "تمت إضافة المطوّر" };
}

export async function toggleDeveloper(form: FormData) {
  const user = await requireAgency(FINANCE);
  const d = await prisma.developer.findFirst({ where: { id: String(form.get("id")), agencyId: user.agencyId } });
  if (!d) return;
  await prisma.developer.update({ where: { id: d.id }, data: { isActive: !d.isActive } });
  revalidateDevs();
}

/** Managers only; refused while the developer still has projects. */
export async function deleteDeveloper(form: FormData) {
  const user = await requireAgency(MANAGERS);
  const d = await prisma.developer.findFirst({
    where: { id: String(form.get("id")), agencyId: user.agencyId },
    include: { _count: { select: { projects: true } } },
  });
  if (!d || d._count.projects > 0) return;
  await prisma.developer.delete({ where: { id: d.id } });
  revalidateDevs();
}
