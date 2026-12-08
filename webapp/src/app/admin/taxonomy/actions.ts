"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import type { ActionResult } from "@/components/client";

const kind = z.enum(["type", "district", "feature"]);
const name = z.string().trim().min(2, "الاسم قصير جداً").max(60, "الاسم طويل جداً");
const nameEn = z.string().trim().max(60, "الاسم الإنجليزي طويل جداً").optional().transform((v) => v || null);
const icon = z.string().trim().regex(/^[A-Za-z0-9]{0,40}$/, "مفتاح الأيقونة: حروف إنجليزية وأرقام فقط (مثل Car)").optional().transform((v) => v || null);
const kindLabel = { type: "نوع عقار", district: "منطقة", feature: "ميزة" } as const;
type Patch = { name?: string; nameEn?: string | null; icon?: string | null; isActive?: boolean; sortOrder?: number };

// Both tables share the same shape apart from the label column; expose them through one tiny adapter.
const repo = (k: z.infer<typeof kind>) =>
  k === "type"
    ? {
        list: () => prisma.propertyType.findMany({ orderBy: [{ sortOrder: "asc" }, { labelAr: "asc" }] }).then((r) => r.map((x) => ({ ...x, name: x.labelAr }))),
        find: (id: string) => prisma.propertyType.findUnique({ where: { id } }).then((x) => x && { ...x, name: x.labelAr }),
        exists: (n: string, notId?: string) => prisma.propertyType.count({ where: { labelAr: n, id: notId ? { not: notId } : undefined } }),
        create: (n: string, sortOrder: number, en: string | null, ic: string | null) =>
          prisma.propertyType.create({ data: { labelAr: n, labelEn: en, icon: ic, slug: `t-${Date.now().toString(36)}`, sortOrder } }),
        update: (id: string, data: Patch) =>
          prisma.propertyType.update({ where: { id }, data: { labelAr: data.name, labelEn: data.nameEn, icon: data.icon, isActive: data.isActive, sortOrder: data.sortOrder } }),
      }
    : k === "feature"
    ? {
        list: () => prisma.feature.findMany({ orderBy: [{ sortOrder: "asc" }, { labelAr: "asc" }] }).then((r) => r.map((x) => ({ ...x, name: x.labelAr }))),
        find: (id: string) => prisma.feature.findUnique({ where: { id } }).then((x) => x && { ...x, name: x.labelAr }),
        exists: (n: string, notId?: string) => prisma.feature.count({ where: { labelAr: n, id: notId ? { not: notId } : undefined } }),
        create: (n: string, sortOrder: number, en: string | null, ic: string | null) =>
          prisma.feature.create({ data: { labelAr: n, labelEn: en, icon: ic, slug: `f-${Date.now().toString(36)}`, sortOrder } }),
        update: (id: string, data: Patch) =>
          prisma.feature.update({ where: { id }, data: { labelAr: data.name, labelEn: data.nameEn, icon: data.icon, isActive: data.isActive, sortOrder: data.sortOrder } }),
      }
    : {
        list: () => prisma.district.findMany({ orderBy: [{ sortOrder: "asc" }, { nameAr: "asc" }] }).then((r) => r.map((x) => ({ ...x, name: x.nameAr }))),
        find: (id: string) => prisma.district.findUnique({ where: { id } }).then((x) => x && { ...x, name: x.nameAr }),
        exists: (n: string, notId?: string) => prisma.district.count({ where: { nameAr: n, id: notId ? { not: notId } : undefined } }),
        create: (n: string, sortOrder: number, en: string | null) =>
          prisma.district.create({ data: { nameAr: n, nameEn: en, slug: `d-${Date.now().toString(36)}`, sortOrder } }),
        update: (id: string, data: Patch) =>
          prisma.district.update({ where: { id }, data: { nameAr: data.name, nameEn: data.nameEn, isActive: data.isActive, sortOrder: data.sortOrder } }),
      };

export async function addItem(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = z.object({ kind, name, nameEn, icon }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "بيانات غير صالحة" };
  const r = repo(parsed.data.kind);
  if (await r.exists(parsed.data.name)) return { error: "هذا الاسم موجود مسبقاً" };
  const all = await r.list();
  const created = await r.create(parsed.data.name, all.length, parsed.data.nameEn, parsed.data.icon);
  await logAudit(admin.name, "taxonomy.create", `إضافة ${kindLabel[parsed.data.kind]}: ${parsed.data.name}`, parsed.data.kind, created.id);
  revalidatePath("/admin/taxonomy");
  return { ok: true, message: "تمت الإضافة" };
}

export async function renameItem(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = z.object({ kind, id: z.string().min(1), name, nameEn, icon }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "بيانات غير صالحة" };
  const { id, name: n, kind: k } = parsed.data;
  const r = repo(k);
  const item = await r.find(id);
  if (!item) return { error: "العنصر غير موجود" };
  const patch: Patch = { name: n, nameEn: parsed.data.nameEn, ...(k === "district" ? {} : { icon: parsed.data.icon }) };
  if (item.name !== n && (await r.exists(n, id))) return { error: "هذا الاسم موجود مسبقاً" };
  // Listings store type/district labels as text, so carry a rename through to them (features are a relation).
  await prisma.$transaction([
    r.update(id, patch),
    ...(item.name === n || k === "feature"
      ? []
      : [
          k === "type"
            ? prisma.listing.updateMany({ where: { propertyTypeAr: item.name }, data: { propertyTypeAr: n } })
            : prisma.listing.updateMany({ where: { districtAr: item.name }, data: { districtAr: n } }),
        ]),
  ]);
  if (item.name !== n) await logAudit(admin.name, "taxonomy.rename", `${kindLabel[parsed.data.kind]}: ${item.name} ← ${n}`, parsed.data.kind, id);
  revalidatePath("/admin/taxonomy");
  return { ok: true }; // the updated field is the feedback; an inline message breaks the row
}

export async function toggleItem(form: FormData) {
  const admin = await requireAdmin();
  const parsed = z.object({ kind, id: z.string().min(1) }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return;
  const r = repo(parsed.data.kind);
  const item = await r.find(parsed.data.id);
  if (!item) return;
  await r.update(item.id, { isActive: !item.isActive });
  await logAudit(admin.name, item.isActive ? "taxonomy.disable" : "taxonomy.enable", `${item.isActive ? "تعطيل" : "تفعيل"} ${kindLabel[parsed.data.kind]}: ${item.name}`, parsed.data.kind, item.id);
  revalidatePath("/admin/taxonomy");
}

export async function moveItem(form: FormData) {
  const admin = await requireAdmin();
  const parsed = z.object({ kind, id: z.string().min(1), dir: z.enum(["up", "down"]) }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return;
  const r = repo(parsed.data.kind);
  const all = await r.list();
  const i = all.findIndex((x) => x.id === parsed.data.id);
  const j = parsed.data.dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= all.length) return;
  [all[i], all[j]] = [all[j], all[i]];
  // Rewrite every sortOrder as its index so ties in seeded data can't block a move.
  await prisma.$transaction(all.map((x, idx) => r.update(x.id, { sortOrder: idx })));
  await logAudit(admin.name, "taxonomy.reorder", `نقل ${kindLabel[parsed.data.kind]} "${all[j].name}" ${parsed.data.dir === "up" ? "للأعلى" : "للأسفل"}`, parsed.data.kind, parsed.data.id);
  revalidatePath("/admin/taxonomy");
}
