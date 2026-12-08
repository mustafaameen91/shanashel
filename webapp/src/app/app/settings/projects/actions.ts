"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAgency, MANAGERS } from "@/lib/session";
import type { ActionResult } from "@/components/client";

const done = (message?: string): ActionResult => {
  revalidatePath("/app/settings/projects");
  revalidatePath("/app/settings/meta");
  return { ok: true, message };
};

const saveSchema = z.object({
  id: z.string().optional(),
  nameAr: z.string().trim().min(2, "اكتب اسم المشروع").max(120),
  developerId: z.string().min(1, "اختر المطوّر"),
  districtAr: z.string().trim().max(120).optional().default(""),
});

export async function saveSettingsProject(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(MANAGERS);
  const r = saveSchema.safeParse(Object.fromEntries(form));
  if (!r.success) return { error: r.error.issues[0]?.message ?? "تحقق من الحقول" };
  const a = user.agencyId;
  const { id, nameAr, developerId, districtAr } = r.data;
  if (!(await prisma.developer.findFirst({ where: { id: developerId, agencyId: a } }))) return { error: "المطوّر غير موجود" };
  const clash = await prisma.project.findFirst({ where: { agencyId: a, nameAr, ...(id ? { id: { not: id } } : {}) }, select: { id: true } });
  if (clash) return { error: "يوجد مشروع بهذا الاسم" };
  if (id) {
    const { count } = await prisma.project.updateMany({ where: { id, agencyId: a }, data: { nameAr, developerId, districtAr } });
    if (!count) return { error: "المشروع غير موجود" };
    return done("حُفظ المشروع");
  }
  await prisma.project.create({ data: { agencyId: a, nameAr, developerId, districtAr } });
  return done("أُضيف المشروع");
}

const idOf = (form: FormData) => String(form.get("id") ?? "");

export async function toggleSettingsProject(form: FormData) {
  const user = await requireAgency(MANAGERS);
  const p = await prisma.project.findFirst({ where: { id: idOf(form), agencyId: user.agencyId }, select: { id: true, isActive: true } });
  if (!p) return;
  // A stopped project can't stay the Meta default.
  await prisma.project.updateMany({ where: { id: p.id, agencyId: user.agencyId }, data: { isActive: !p.isActive, ...(p.isActive ? { isMetaDefault: false } : {}) } });
  done();
}

export async function deleteSettingsProject(form: FormData) {
  const user = await requireAgency(MANAGERS);
  const p = await prisma.project.findFirst({
    where: { id: idOf(form), agencyId: user.agencyId },
    select: { id: true, _count: { select: { leads: true, sales: true, units: true, cashEntries: true } } },
  });
  if (!p) return;
  const c = p._count;
  if (c.leads || c.sales || c.units || c.cashEntries) return; // UI hides delete for used projects; this is the server-side guard
  await prisma.project.deleteMany({ where: { id: p.id, agencyId: user.agencyId } });
  done();
}

/** At most one Meta default per agency: clear the flag everywhere, then set it. */
export async function setMetaDefault(form: FormData) {
  const user = await requireAgency(MANAGERS);
  const a = user.agencyId;
  const projectId = idOf(form) || null;
  if (projectId && !(await prisma.project.findFirst({ where: { id: projectId, agencyId: a, isActive: true } }))) return;
  await prisma.$transaction([
    prisma.project.updateMany({ where: { agencyId: a, isMetaDefault: true }, data: { isMetaDefault: false } }),
    ...(projectId ? [prisma.project.updateMany({ where: { id: projectId, agencyId: a }, data: { isMetaDefault: true } })] : []),
  ]);
  done();
}
