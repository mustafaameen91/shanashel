"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { FINANCE, MANAGERS, requireAgency } from "@/lib/session";
import { removeFile, saveImage, UploadError } from "@/lib/files";
import type { ActionResult } from "@/components/client";

const fail = (e: z.ZodError) => ({ error: e.issues[0]?.message ?? "تحقق من الحقول" });
const opt = (v: FormDataEntryValue | null) => (v == null || String(v).trim() === "" ? undefined : String(v).trim());

function revalidateCatalog(projectId?: string) {
  revalidatePath("/app/projects");
  revalidatePath("/app/developers", "layout");
  if (projectId) revalidatePath(`/app/projects/${projectId}`);
}

/** A project of the caller's agency, or null. */
const ownProject = (agencyId: string, id: string) => prisma.project.findFirst({ where: { id, agencyId } });

// ── Projects ────────────────────────────────────────────────────────────────

const projectSchema = z.object({
  developerId: z.string().min(1, "اختر المطوّر"),
  nameAr: z.string().trim().min(2, "اكتب اسم المشروع").max(120),
  districtAr: z.string().trim().min(2, "اختر المنطقة").max(80),
  defaultCommissionPct: z.coerce.number().min(0, "النسبة لا تكون سالبة").max(20, "النسبة أعلى من المعتاد، تحقق منها"),
  status: z.enum(["READY", "OFF_PLAN"]),
  isActive: z.boolean(),
});

export async function saveProject(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(FINANCE);
  const parsed = projectSchema.safeParse({
    developerId: form.get("developerId"),
    nameAr: form.get("nameAr"),
    districtAr: form.get("districtAr"),
    defaultCommissionPct: form.get("defaultCommissionPct"),
    status: form.get("status") || "READY",
    isActive: form.get("isActive") !== "0",
  });
  if (!parsed.success) return fail(parsed.error);
  // Developers are per agency: never attach a project to another agency's developer.
  const dev = await prisma.developer.findFirst({ where: { id: parsed.data.developerId, agencyId: user.agencyId }, select: { id: true } });
  if (!dev) return { error: "المطوّر غير موجود" };

  const id = opt(form.get("id"));
  const existing = id ? await ownProject(user.agencyId, id) : null;
  if (id && !existing) return { error: "المشروع غير موجود" };

  let imageUrl: string | null | undefined;
  const file = form.get("image");
  if (file instanceof File && file.size > 0) {
    try {
      imageUrl = await saveImage(file, { visibility: "public", folder: "projects" });
    } catch (e) {
      if (e instanceof UploadError) return { error: e.message };
      throw e;
    }
  } else if (form.get("removeImage") === "1") imageUrl = null;

  const data = { ...parsed.data, ...(imageUrl !== undefined ? { imageUrl } : {}) };
  if (existing) {
    await prisma.project.update({ where: { id: existing.id }, data });
    if (imageUrl !== undefined && existing.imageUrl !== imageUrl) await removeFile(existing.imageUrl);
  } else {
    await prisma.project.create({ data: { ...data, agencyId: user.agencyId } });
  }
  revalidateCatalog(existing?.id);
  return { ok: true, message: existing ? "تم حفظ المشروع" : "تمت إضافة المشروع" };
}

/** Managers only, and only when nothing references the project. */
export async function deleteProject(form: FormData) {
  const user = await requireAgency(MANAGERS);
  const p = await prisma.project.findFirst({
    where: { id: String(form.get("id")), agencyId: user.agencyId },
    include: { _count: { select: { units: true, sales: true, leads: true, cashEntries: true } } },
  });
  if (!p) return;
  const c = p._count;
  if (c.units + c.sales + c.leads + c.cashEntries > 0) return;
  await prisma.project.delete({ where: { id: p.id } });
  await removeFile(p.imageUrl);
  revalidateCatalog();
}

// ── Buildings ───────────────────────────────────────────────────────────────

export async function saveBuilding(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(FINANCE);
  const parsed = z
    .object({
      projectId: z.string().min(1),
      nameAr: z.string().trim().min(1, "اكتب اسم المبنى").max(80),
      floors: z.coerce.number().int().min(0).max(200, "عدد الطوابق غير منطقي").optional(),
      sortOrder: z.coerce.number().int().min(0).max(999).default(0),
    })
    .safeParse({ projectId: form.get("projectId"), nameAr: form.get("nameAr"), floors: opt(form.get("floors")), sortOrder: opt(form.get("sortOrder")) });
  if (!parsed.success) return fail(parsed.error);
  const { projectId, ...data } = parsed.data;
  if (!(await ownProject(user.agencyId, projectId))) return { error: "المشروع غير موجود" };
  const id = opt(form.get("id"));
  if (id) {
    const r = await prisma.building.updateMany({ where: { id, projectId }, data: { ...data, floors: data.floors ?? null } });
    if (!r.count) return { error: "المبنى غير موجود" };
  } else {
    await prisma.building.create({ data: { ...data, projectId } });
  }
  revalidateCatalog(projectId);
  return { ok: true, message: id ? "تم حفظ المبنى" : "تمت إضافة المبنى" };
}

export async function deleteBuilding(form: FormData) {
  const user = await requireAgency(FINANCE);
  const b = await prisma.building.findFirst({
    where: { id: String(form.get("id")), project: { agencyId: user.agencyId } },
    include: { _count: { select: { units: true } } },
  });
  if (!b || b._count.units > 0) return;
  await prisma.building.delete({ where: { id: b.id } });
  revalidateCatalog(b.projectId);
}

// ── Payment plans ───────────────────────────────────────────────────────────

export async function savePlan(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(FINANCE);
  const parsed = z
    .object({
      projectId: z.string().min(1),
      nameAr: z.string().trim().min(2, "اكتب اسم الخطة").max(80),
      downPaymentPct: z.coerce.number().int("نسبة صحيحة فقط").min(0).max(100, "المقدمة لا تتجاوز 100%"),
      months: z.coerce.number().int().min(1, "عدد الأشهر 1 على الأقل").max(600),
      noteAr: z.string().trim().max(500).optional(),
    })
    .safeParse({
      projectId: form.get("projectId"), nameAr: form.get("nameAr"), downPaymentPct: form.get("downPaymentPct") || 0,
      months: form.get("months"), noteAr: opt(form.get("noteAr")),
    });
  if (!parsed.success) return fail(parsed.error);
  const { projectId, ...data } = parsed.data;
  if (!(await ownProject(user.agencyId, projectId))) return { error: "المشروع غير موجود" };
  const id = opt(form.get("id"));
  if (id) {
    const r = await prisma.paymentPlan.updateMany({ where: { id, projectId }, data: { ...data, noteAr: data.noteAr ?? null } });
    if (!r.count) return { error: "الخطة غير موجودة" };
  } else {
    await prisma.paymentPlan.create({ data: { ...data, projectId } });
  }
  revalidateCatalog(projectId);
  return { ok: true, message: id ? "تم حفظ الخطة" : "تمت إضافة الخطة" };
}

export async function deletePlan(form: FormData) {
  const user = await requireAgency(FINANCE);
  const p = await prisma.paymentPlan.findFirst({ where: { id: String(form.get("id")), project: { agencyId: user.agencyId } } });
  if (!p) return;
  await prisma.paymentPlan.delete({ where: { id: p.id } }); // units keep existing, plan set to null
  revalidateCatalog(p.projectId);
}

// ── Units ───────────────────────────────────────────────────────────────────

const soldWhere = { status: "CONFIRMED" as const };

const unitSchema = z.object({
  projectId: z.string().min(1),
  code: z.string().trim().min(1, "اكتب رمز الوحدة").max(30),
  buildingId: z.string().optional(),
  paymentPlanId: z.string().optional(),
  floor: z.coerce.number().int().min(-5).max(200),
  propertyTypeAr: z.string().trim().max(40).optional(),
  areaSize: z.coerce.number().int().positive("أدخل المساحة").max(1_000_000),
  bedrooms: z.coerce.number().int().min(0).max(50),
  bathrooms: z.coerce.number().int().min(0).max(50),
  priceIqd: z.coerce.number().int().positive("أدخل السعر"),
  priceCurrency: z.enum(["IQD", "USD"]),
  status: z.enum(["AVAILABLE", "RESERVED"]),
});

/** Create or edit a unit. A unit with a confirmed sale is locked (SOLD comes from the sale). */
export async function saveUnit(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(FINANCE);
  const parsed = unitSchema.safeParse({
    projectId: form.get("projectId"),
    code: form.get("code"),
    buildingId: opt(form.get("buildingId")),
    paymentPlanId: opt(form.get("paymentPlanId")),
    floor: form.get("floor") || 0,
    propertyTypeAr: opt(form.get("propertyTypeAr")),
    areaSize: form.get("areaSize"),
    bedrooms: form.get("bedrooms") || 0,
    bathrooms: form.get("bathrooms") || 0,
    priceIqd: String(form.get("priceIqd") ?? "").replace(/[^\d]/g, ""),
    priceCurrency: form.get("priceCurrency") || "IQD",
    status: form.get("status") || "AVAILABLE",
  });
  if (!parsed.success) return fail(parsed.error);
  const d = parsed.data;
  const project = await ownProject(user.agencyId, d.projectId);
  if (!project) return { error: "المشروع غير موجود" };
  if (d.buildingId && !(await prisma.building.findFirst({ where: { id: d.buildingId, projectId: project.id } }))) return { error: "المبنى غير موجود" };
  if (d.paymentPlanId && !(await prisma.paymentPlan.findFirst({ where: { id: d.paymentPlanId, projectId: project.id } }))) return { error: "خطة الدفع غير موجودة" };

  const id = opt(form.get("id"));
  const dup = await prisma.unit.findFirst({ where: { projectId: project.id, code: d.code, ...(id ? { NOT: { id } } : {}) } });
  if (dup) return { error: "يوجد وحدة بنفس الرمز في هذا المشروع" };

  const data = {
    code: d.code, floor: d.floor, propertyTypeAr: d.propertyTypeAr ?? null, areaSize: d.areaSize,
    bedrooms: d.bedrooms, bathrooms: d.bathrooms, priceIqd: BigInt(d.priceIqd), priceCurrency: d.priceCurrency,
    status: d.status, buildingId: d.buildingId ?? null, paymentPlanId: d.paymentPlanId ?? null,
  };
  if (id) {
    const unit = await prisma.unit.findFirst({ where: { id, projectId: project.id }, include: { _count: { select: { sales: { where: soldWhere } } } } });
    if (!unit) return { error: "الوحدة غير موجودة" };
    if (unit._count.sales > 0) return { error: "الوحدة مُباعة ببيع مؤكد ولا يمكن تعديلها" };
    await prisma.unit.update({ where: { id }, data });
  } else {
    await prisma.unit.create({ data: { ...data, projectId: project.id } });
  }
  revalidateCatalog(project.id);
  return { ok: true, message: id ? "تم حفظ الوحدة" : "تمت إضافة الوحدة" };
}

/** Delete only a unit no sale points at (a confirmed sale makes it SOLD; drafts still reference it). */
export async function deleteUnit(form: FormData) {
  const user = await requireAgency(FINANCE);
  const u = await prisma.unit.findFirst({
    where: { id: String(form.get("id")), project: { agencyId: user.agencyId } },
    include: { _count: { select: { sales: true } } },
  });
  if (!u || u._count.sales > 0) return;
  await prisma.unit.delete({ where: { id: u.id } });
  revalidateCatalog(u.projectId);
}

export async function setUnitStatus(unitId: string, status: string) {
  const user = await requireAgency(FINANCE);
  if (status !== "AVAILABLE" && status !== "RESERVED") return;
  const unit = await prisma.unit.findFirst({
    where: { id: unitId, project: { agencyId: user.agencyId } },
    select: { projectId: true, _count: { select: { sales: { where: soldWhere } } } },
  });
  if (!unit || unit._count.sales > 0) return;
  await prisma.unit.update({ where: { id: unitId }, data: { status } });
  revalidateCatalog(unit.projectId);
}
