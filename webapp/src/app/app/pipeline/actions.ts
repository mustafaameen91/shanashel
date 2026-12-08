"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAgency, allowedTracks, isManager, CRM } from "@/lib/session";
import { normalizePhone } from "@/lib/format";
import { notify } from "@/lib/notify";
import { createDraftSaleFromLead } from "@/lib/bridge";
import { eligibleWhere, moveLeadToStage, pipelineScope, type MoveResult } from "@/lib/pipeline";

type Result = { ok: true; message?: string } | { ok: false; error: string };

function refresh(leadId?: string) {
  revalidatePath("/app/pipeline", "layout");
  revalidatePath("/app/leads");
  if (leadId) revalidatePath(`/app/leads/${leadId}`);
}

const id = z.string().min(1).max(40);

async function done(leadId: string, r: MoveResult) {
  if (r.ok) refresh(leadId);
  return r;
}

export async function moveLead(leadId: string, stageId: string): Promise<MoveResult> {
  const user = await requireAgency(CRM);
  const p = z.object({ leadId: id, stageId: id }).safeParse({ leadId, stageId });
  if (!p.success) return { ok: false, error: "طلب غير صالح" };
  return done(leadId, await moveLeadToStage(user, p.data.leadId, p.data.stageId));
}

async function closingStage(agencyId: string, leadId: string, scope: ReturnType<typeof pipelineScope>, kind: "isWon" | "isLost") {
  const lead = await prisma.lead.findFirst({ where: { id: leadId, ...scope }, select: { track: true } });
  if (!lead) return null;
  return prisma.leadStage.findFirst({ where: { agencyId, track: lead.track, [kind]: true }, orderBy: { sort: "asc" } });
}

export async function markWon(leadId: string): Promise<MoveResult> {
  const user = await requireAgency(CRM);
  if (!id.safeParse(leadId).success) return { ok: false, error: "طلب غير صالح" };
  const stage = await closingStage(user.agencyId, leadId, pipelineScope(user), "isWon");
  if (!stage) return { ok: false, error: "لا توجد مرحلة فوز في هذا المسار." };
  return done(leadId, await moveLeadToStage(user, leadId, stage.id));
}

export async function markLost(leadId: string, reason: string): Promise<MoveResult> {
  const user = await requireAgency(CRM);
  const p = z.object({ leadId: id, reason: z.string().trim().min(2, "اكتب سبب الخسارة").max(300, "السبب طويل") }).safeParse({ leadId, reason });
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const stage = await closingStage(user.agencyId, leadId, pipelineScope(user), "isLost");
  if (!stage) return { ok: false, error: "لا توجد مرحلة خسارة في هذا المسار." };
  return done(leadId, await moveLeadToStage(user, leadId, stage.id, { lostReason: p.data.reason }));
}

export async function setStars(leadId: string, stars: number): Promise<Result> {
  const user = await requireAgency(CRM);
  const p = z.object({ leadId: id, stars: z.number().int().min(0).max(3) }).safeParse({ leadId, stars });
  if (!p.success) return { ok: false, error: "قيمة غير صالحة" };
  const r = await prisma.lead.updateMany({ where: { id: p.data.leadId, ...pipelineScope(user) }, data: { stars: p.data.stars } });
  if (!r.count) return { ok: false, error: "الطلب غير موجود أو لا تملك صلاحية تعديله." };
  refresh(leadId);
  return { ok: true };
}

export async function setProject(leadId: string, projectId: string): Promise<Result> {
  const user = await requireAgency(CRM);
  const p = z.object({ leadId: id, projectId: id }).safeParse({ leadId, projectId });
  if (!p.success) return { ok: false, error: "اختر مشروعاً" };
  const project = await prisma.project.findFirst({ where: { id: p.data.projectId, agencyId: user.agencyId }, select: { nameAr: true } });
  if (!project) return { ok: false, error: "المشروع غير موجود" };
  const r = await prisma.lead.updateMany({ where: { id: p.data.leadId, ...pipelineScope(user) }, data: { projectId: p.data.projectId } });
  if (!r.count) return { ok: false, error: "الطلب غير موجود أو لا تملك صلاحية تعديله." };
  refresh(leadId);
  return { ok: true, message: `المشروع الآن: ${project.nameAr}` };
}

const money = z
  .string()
  .trim()
  .transform((v) => v.replace(/[^\d]/g, ""))
  .refine((v) => v.length <= 15, "المبلغ كبير جداً")
  .transform((v) => (v ? BigInt(v) : null));

const dealSchema = z.object({
  value: money,
  expectedClose: z.string().trim().refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), "تاريخ غير صحيح"),
  stars: z.coerce.number().int().min(0).max(3),
  projectId: id,
});

/** Edit deal: value, expected close, stars, project. */
export async function saveDeal(leadId: string, form: FormData): Promise<Result> {
  const user = await requireAgency(CRM);
  const p = dealSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const project = await prisma.project.findFirst({ where: { id: p.data.projectId, agencyId: user.agencyId }, select: { id: true } });
  if (!project) return { ok: false, error: "المشروع غير موجود" };
  const r = await prisma.lead.updateMany({
    where: { id: leadId, ...pipelineScope(user) },
    data: {
      valueIqd: p.data.value,
      expectedClose: p.data.expectedClose ? new Date(`${p.data.expectedClose}T00:00:00Z`) : null,
      stars: p.data.stars,
      projectId: project.id,
    },
  });
  if (!r.count) return { ok: false, error: "الطلب غير موجود أو لا تملك صلاحية تعديله." };
  refresh(leadId);
  return { ok: true, message: "حُفظت الصفقة" };
}

const newSchema = z.object({
  name: z.string().trim().min(2, "اكتب اسم العميل").max(120),
  phone: z.string().trim().min(1, "اكتب رقم الهاتف"),
  projectId: z.string().trim().min(1, "اختر المشروع"),
  value: money,
  stageId: id,
  assignTo: z.string().trim().optional(),
});

/** "+ إضافة" on a column: a new lead created straight into that stage. */
export async function createDeal(form: FormData): Promise<Result> {
  const user = await requireAgency(CRM);
  const p = newSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const d = p.data;
  const a = user.agencyId;
  const phone = normalizePhone(d.phone);
  if (!phone) return { ok: false, error: "رقم الهاتف غير صحيح. اكتبه بصيغة 07XX XXX XXXX" };

  const [stage, project] = await Promise.all([
    prisma.leadStage.findFirst({ where: { id: d.stageId, agencyId: a, track: { in: allowedTracks(user.role) } } }),
    prisma.project.findFirst({ where: { id: d.projectId, agencyId: a }, select: { id: true } }),
  ]);
  if (!stage) return { ok: false, error: "المرحلة غير موجودة" };
  if (!project) return { ok: false, error: "المشروع غير موجود" };
  if (stage.isLost) return { ok: false, error: "لا يمكن إضافة صفقة جديدة إلى مرحلة الخسارة" };

  // Agents own what they create; managers may hand it to an eligible person on this track.
  let agentId = user.id;
  if (isManager(user.role) && d.assignTo && d.assignTo !== "me") {
    const agent = await prisma.user.findFirst({ where: { id: d.assignTo, ...eligibleWhere(a, stage.track) }, select: { id: true } });
    if (!agent) return { ok: false, error: "الموظف المختار لا يعمل على هذا المسار" };
    agentId = agent.id;
  }

  const client =
    (await prisma.client.findUnique({ where: { agencyId_phone: { agencyId: a, phone } } })) ??
    (await prisma.client.create({ data: { agencyId: a, name: d.name, phone, createdById: user.id } }));
  const now = new Date();

  const lead = await prisma.lead.create({
    data: {
      agencyId: a,
      clientId: client.id,
      stageId: stage.id,
      track: stage.track,
      purpose: stage.track,
      agentId,
      projectId: project.id,
      source: "OTHER",
      valueIqd: d.value,
      createdById: user.id,
      assignedAt: now,
      closedAt: stage.isWon ? now : null,
      // No response timer when the creator works the lead; otherwise the agency default.
      slaDueAt: agentId !== user.id && user.agency.defaultSlaMin > 0 ? new Date(now.getTime() + user.agency.defaultSlaMin * 60_000) : null,
    },
  });
  await prisma.activity.create({
    data: { agencyId: a, leadId: lead.id, clientId: client.id, authorId: user.id, type: "SYSTEM", body: `فُتحت صفقة جديدة في مرحلة «${stage.name}» من لوحة المبيعات.` },
  });
  if (agentId !== user.id) {
    await notify(a, [agentId], { type: "LEAD_ASSIGNED", title: `طلب جديد مُسند إليك: ${client.name}`, link: `/app/leads/${lead.id}`, entityType: "lead", entityId: lead.id });
  }
  if (stage.isWon) {
    await createDraftSaleFromLead(a, lead.id, user.id);
  }
  refresh(lead.id);
  return { ok: true, message: "أُضيفت الصفقة" };
}
