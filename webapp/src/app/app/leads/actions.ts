"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Track } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAgency, isManager, allowedTracks, CRM, MANAGERS, type AgencyUser } from "@/lib/session";
import { normalizePhone } from "@/lib/format";
import { sourceLabel, trackLabel } from "@/lib/labels";
import { notify } from "@/lib/notify";
import { removeDraftSaleForLead } from "@/lib/bridge";
import { CAN_WORK, canWorkTrack, effectiveSla, markLeadResponded, pickNextAgent, reassignLead, slaDeadline } from "@/lib/leads";
import type { ActionResult } from "@/components/client";
import { moveLeadToStage } from "@/lib/pipeline";
import { leadScope } from "./_lib/stage";

const opt = z.string().trim().optional().transform((v) => v || null);
const money = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v.replace(/[^\d]/g, "") : ""))
  .refine((v) => v.length <= 15, "المبلغ كبير جداً")
  .transform((v) => (v ? BigInt(v) : null));
const sla = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || /^\d{1,5}$/.test(v), "مهلة الرد بالدقائق، رقم صحيح")
  .transform((v) => (v ? Number(v) : null));
const SOURCES = ["LISTING", "WALK_IN", "PHONE", "WHATSAPP", "META_ADS", "REFERRAL", "IMPORT", "EXHIBITION", "OTHER"] as const;

const leadSchema = z.object({
  clientId: opt,
  name: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(30).optional(),
  track: z.enum(["SALE", "RENT"]).optional(),
  source: z.enum(SOURCES),
  channel: z.enum(["CALL", "WHATSAPP", "MESSAGE"]).optional().or(z.literal("")).transform((v) => v || null),
  interest: z.string().trim().max(2000, "الاهتمام طويل").optional().transform((v) => v || null),
  budget: money,
  value: money,
  projectId: z.string().min(1, "اختر المشروع"),
  listingId: opt,
  slaMinutes: sla,
  assignTo: opt,
  stageId: opt,
});

function revalidateLeads(leadId?: string) {
  if (leadId) revalidatePath(`/app/leads/${leadId}`);
  revalidatePath("/app/leads");
  revalidatePath("/app/pipeline", "layout");
}

async function activeProject(agencyId: string, id: string) {
  return prisma.project.findFirst({ where: { id, agencyId, isActive: true }, select: { id: true } });
}

/** Lead creation. Agents own what they create on their own track; managers choose track and assignee. */
export async function createLead(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(CRM);
  const parsed = leadSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const a = user.agencyId;
  const manager = isManager(user.role);
  const tracks = allowedTracks(user.role);
  const track: Track = manager ? (d.track ?? "SALE") : tracks[0];
  if (!tracks.includes(track)) return { error: "لا تملك صلاحية هذا المسار" };

  // Client: picked (prefilled from the client page) or found/created by phone.
  let client: { id: string; name: string } | null = null;
  if (d.clientId) {
    client = await prisma.client.findFirst({ where: { id: d.clientId, agencyId: a }, select: { id: true, name: true } });
    if (!client) return { error: "العميل غير موجود" };
  } else {
    if (!d.name || d.name.length < 2) return { error: "اكتب اسم العميل" };
    const phone = normalizePhone(d.phone ?? "");
    if (!phone) return { error: "رقم الهاتف غير صحيح. اكتبه بصيغة 07XX XXX XXXX" };
    client =
      (await prisma.client.findUnique({ where: { agencyId_phone: { agencyId: a, phone } }, select: { id: true, name: true } })) ??
      (await prisma.client.create({ data: { agencyId: a, name: d.name, phone, createdById: user.id }, select: { id: true, name: true } }));
  }

  const [project, listing, stage] = await Promise.all([
    activeProject(a, d.projectId),
    d.listingId ? prisma.listing.findFirst({ where: { id: d.listingId, agencyId: a }, select: { id: true } }) : null,
    prisma.leadStage.findFirst({
      where: { agencyId: a, track, ...(d.stageId ? { id: d.stageId } : {}) },
      orderBy: [{ isDefault: "desc" }, { sort: "asc" }],
    }),
  ]);
  if (!project) return { error: "اختر مشروعاً فعّالاً" };
  if (d.listingId && !listing) return { error: "الإعلان غير موجود" };
  if (!stage) return { error: `لا توجد مراحل لمسار ال${trackLabel[track]}. أضفها من إعدادات خط المبيعات أولاً.` };

  // Assignee: agents -> themselves; managers -> auto (round-robin), me, or a named eligible person.
  let agentId: string | null = user.id;
  let reason: "ROUND_ROBIN" | "MANUAL" = "MANUAL";
  if (manager && d.assignTo !== "me") {
    if (!d.assignTo || d.assignTo === "auto") {
      agentId = await pickNextAgent(a, track);
      reason = "ROUND_ROBIN";
    } else {
      const named = await prisma.user.findFirst({ where: { id: d.assignTo, agencyId: a, ...CAN_WORK }, select: { id: true, role: true } });
      if (!named || !canWorkTrack(named.role, track)) return { error: "الموظف المختار لا يعمل على هذا المسار" };
      agentId = named.id;
    }
  }

  const now = new Date();
  const agentName = agentId ? (await prisma.user.findUnique({ where: { id: agentId }, select: { name: true } }))?.name : null;
  const lead = await prisma.$transaction(async (tx) => {
    const created = await tx.lead.create({
      data: {
        agencyId: a, clientId: client.id, stageId: stage.id, track, purpose: track,
        agentId, assignedAt: agentId ? now : null,
        listingId: listing?.id ?? null, projectId: project.id,
        source: d.source, channel: d.channel, interest: d.interest, budgetIqd: d.budget, valueIqd: d.value,
        slaMinutes: d.slaMinutes, createdById: user.id,
        // No response timer when the creator will work the lead themselves.
        slaDueAt: agentId && agentId !== user.id ? slaDeadline(effectiveSla(d.slaMinutes, user.agency.defaultSlaMin), now) : null,
      },
    });
    if (agentId) await tx.leadReassignment.create({ data: { agencyId: a, leadId: created.id, fromUserId: null, toUserId: agentId, reason } });
    await tx.activity.create({
      data: {
        agencyId: a, leadId: created.id, clientId: client.id, authorId: user.id, type: "SYSTEM",
        body: `أُنشئ الطلب (${sourceLabel[d.source]}، ${trackLabel[track]}) و${agentName ? `أُسند إلى ${agentName}` : "لم يُسند لأحد لعدم وجود وكلاء متاحين"}.`,
      },
    });
    return created;
  });

  if (agentId && agentId !== user.id) {
    await notify(a, [agentId], {
      type: "LEAD_ASSIGNED", title: `طلب جديد: ${client.name}`, body: d.interest ?? sourceLabel[d.source],
      link: `/app/leads/${lead.id}`, entityType: "lead", entityId: lead.id,
    });
  }
  revalidateLeads();
  revalidatePath(`/app/clients/${client.id}`);
  return { ok: true, message: agentName ? `أُضيف الطلب وأُسند إلى ${agentName}` : "أُضيف الطلب دون إسناد" };
}

const idOf = (form: FormData) => String(form.get("leadId") ?? "");
async function ownLead(user: AgencyUser, id: string) {
  return prisma.lead.findFirst({ where: { id, ...leadScope(user) } });
}

const editSchema = z.object({
  source: z.enum(SOURCES),
  channel: z.enum(["CALL", "WHATSAPP", "MESSAGE"]).optional().or(z.literal("")).transform((v) => v || null),
  purpose: z.enum(["SALE", "RENT"]),
  interest: z.string().trim().max(2000, "الاهتمام طويل").optional().transform((v) => v || null),
  budget: money,
  value: money,
  projectId: z.string().min(1, "اختر المشروع"),
  listingId: opt,
  slaMinutes: sla,
  track: z.enum(["SALE", "RENT"]).optional(),
});

/** Edit after creation. Track changes are for managers and move the lead to the new track's entry stage. */
export async function updateLead(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(CRM);
  const parsed = editSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const lead = await prisma.lead.findFirst({ where: { id: idOf(form), ...leadScope(user) }, include: { agent: { select: { role: true } } } });
  if (!lead) return { error: "الطلب غير موجود" };
  if (!(await activeProject(user.agencyId, d.projectId))) return { error: "اختر مشروعاً فعّالاً" };
  if (d.listingId && !(await prisma.listing.findFirst({ where: { id: d.listingId, agencyId: user.agencyId }, select: { id: true } }))) return { error: "الإعلان غير موجود" };

  let trackData = {};
  if (isManager(user.role) && d.track && d.track !== lead.track) {
    if (lead.closedAt) return { error: "لا يمكن تغيير مسار طلب مغلق" };
    if (lead.agent && !canWorkTrack(lead.agent.role, d.track)) return { error: `الموظف المسند لا يعمل على مسار ال${trackLabel[d.track]}. أعد إسناد الطلب أولاً.` };
    const entry = await prisma.leadStage.findFirst({ where: { agencyId: user.agencyId, track: d.track }, orderBy: [{ isDefault: "desc" }, { sort: "asc" }] });
    if (!entry) return { error: `لا توجد مراحل لمسار ال${trackLabel[d.track]}` };
    trackData = { track: d.track, stageId: entry.id, stageEnteredAt: new Date(), staleNotifiedAt: null };
  }

  await prisma.lead.updateMany({
    where: { id: lead.id, agencyId: user.agencyId },
    data: {
      source: d.source, channel: d.channel, purpose: d.purpose, interest: d.interest, budgetIqd: d.budget, valueIqd: d.value,
      projectId: d.projectId, listingId: d.listingId, slaMinutes: d.slaMinutes, ...trackData,
    },
  });
  if ("track" in trackData) {
    await prisma.activity.create({
      data: { agencyId: user.agencyId, leadId: lead.id, clientId: lead.clientId, authorId: user.id, type: "SYSTEM", body: `نُقل الطلب إلى مسار ال${trackLabel[d.track!]}.` },
    });
  }
  revalidateLeads(lead.id);
  return { ok: true, message: "حُفظت التعديلات" };
}

/** Quick project change from the picker on the lead page. */
export async function setLeadProject(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(CRM);
  const projectId = String(form.get("projectId") ?? "");
  if (!(await activeProject(user.agencyId, projectId))) return { error: "اختر مشروعاً فعّالاً" };
  const { count } = await prisma.lead.updateMany({ where: { id: idOf(form), ...leadScope(user) }, data: { projectId } });
  if (!count) return { error: "الطلب غير موجود" };
  revalidateLeads(idOf(form));
  return { ok: true, message: "تغيّر المشروع" };
}

/** "Contacted" button: logs a call, which records the first response. */
export async function markResponded(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(CRM);
  const lead = await ownLead(user, idOf(form));
  if (!lead) return { error: "الطلب غير موجود" };
  if (lead.respondedAt) return { error: "سُجّل التواصل مسبقاً" };
  await prisma.activity.create({
    data: { agencyId: user.agencyId, leadId: lead.id, clientId: lead.clientId, authorId: user.id, type: "CALL", body: "تم التواصل مع العميل." },
  });
  await prisma.lead.updateMany({ where: { id: lead.id, agencyId: user.agencyId }, data: { lastActionAt: new Date() } });
  await markLeadResponded(user.agencyId, lead.id, user.id);
  revalidateLeads(lead.id);
  return { ok: true, message: "سُجّل وقت الرد" };
}

export async function setStage(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(CRM);
  const r = await moveLeadToStage(user, idOf(form), String(form.get("stageId") ?? ""));
  if (!r.ok) return { error: r.error };
  revalidateLeads(idOf(form));
  return { ok: true, message: r.draftSaleId ? "نُقلت المرحلة وأُنشئت مسودة بيع للمحاسب" : r.draftRemoved ? "نُقلت المرحلة وحُذفت مسودة البيع" : "نُقلت المرحلة" };
}

/** Mark lost with a reason: moves the lead to its track's lost stage. */
export async function markLost(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(CRM);
  const reason = z.string().trim().min(2, "اكتب سبب الخسارة").max(190, "السبب طويل").safeParse(form.get("reason") ?? "");
  if (!reason.success) return { error: reason.error.issues[0].message };
  const lead = await ownLead(user, idOf(form));
  if (!lead) return { error: "الطلب غير موجود" };
  const lost = await prisma.leadStage.findFirst({ where: { agencyId: user.agencyId, track: lead.track, isLost: true }, orderBy: { sort: "asc" } });
  if (!lost) return { error: "لا توجد مرحلة «خسارة» في هذا المسار. أضفها من الإعدادات." };
  const r = await moveLeadToStage(user, lead.id, lost.id, { lostReason: reason.data });
  if (!r.ok) return { error: r.error };
  revalidateLeads(lead.id);
  return { ok: true, message: "سُجّل الطلب كخسارة" };
}

/** Managers: next in turn (auto) or a named eligible person. Restarts the SLA clock. */
export async function reassignLeadAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(MANAGERS);
  const lead = await prisma.lead.findFirst({ where: { id: idOf(form), agencyId: user.agencyId } });
  if (!lead) return { error: "الطلب غير موجود" };
  const target = String(form.get("agentId") ?? "auto");
  let toUserId: string | undefined;
  if (target !== "auto") {
    const named = await prisma.user.findFirst({ where: { id: target, agencyId: user.agencyId, ...CAN_WORK }, select: { id: true, role: true } });
    if (!named || !canWorkTrack(named.role, lead.track)) return { error: "الموظف المختار لا يعمل على هذا المسار" };
    if (named.id === lead.agentId) return { error: "الطلب مسند إليه أصلاً" };
    toUserId = named.id;
  }
  const r = await reassignLead(user.agencyId, lead.id, "MANUAL", { toUserId, byUserId: user.id });
  if (!r) return { error: "لا يوجد موظف آخر متاح لهذا المسار" };
  revalidateLeads(lead.id);
  return { ok: true, message: `أُسند الطلب إلى ${r.toName}` };
}

/** Managers only. Refused when a confirmed sale exists; a draft sale goes with the lead. */
export async function deleteLead(form: FormData): Promise<void> {
  const user = await requireAgency(MANAGERS);
  const lead = await prisma.lead.findFirst({ where: { id: idOf(form), agencyId: user.agencyId }, include: { sale: { select: { status: true } } } });
  if (!lead) redirect("/app/leads");
  if (lead.sale && lead.sale.status !== "DRAFT") redirect(`/app/leads/${lead.id}?e=sale`);
  await removeDraftSaleForLead(user.agencyId, lead.id);
  await prisma.lead.deleteMany({ where: { id: lead.id, agencyId: user.agencyId } });
  await prisma.notification.deleteMany({ where: { agencyId: user.agencyId, entityType: "lead", entityId: lead.id } });
  revalidateLeads();
  revalidatePath(`/app/clients/${lead.clientId}`);
  redirect("/app/leads");
}
