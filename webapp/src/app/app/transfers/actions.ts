"use server";
// Deal transfers with manager approval (four-eyes). The lead stays with its agent until a manager approves.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAgency, allowedTracks, isManager, CRM, MANAGERS } from "@/lib/session";
import { notify, notifyRoles } from "@/lib/notify";
import { eligibleWhere, pipelineScope, trackSlug } from "@/lib/pipeline";

type Result = { ok: true; message?: string } | { ok: false; error: string };
const id = z.string().min(1).max(40);
const note = z.string().trim().max(1000, "الملاحظة طويلة").optional().transform((v) => v || null);

function refresh() {
  revalidatePath("/app/transfers");
  revalidatePath("/app/pipeline", "layout");
}

const markRequestRead = (transferId: string) =>
  prisma.notification.updateMany({ where: { entityType: "transfer", entityId: transferId, type: "DEAL_TRANSFER_REQUEST", isRead: false }, data: { isRead: true } });

/** The lead's owner (or a manager) asks to move it to another eligible person on the same track. */
export async function requestTransfer(leadId: string, form: FormData): Promise<Result> {
  const user = await requireAgency(CRM);
  const p = z.object({ leadId: id, toUserId: z.string().min(1, "اختر الموظف"), note }).safeParse({ leadId, ...Object.fromEntries(form) });
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const a = user.agencyId;

  const lead = await prisma.lead.findFirst({ where: { id: p.data.leadId, ...pipelineScope(user) }, include: { client: { select: { name: true } }, agent: { select: { name: true } } } });
  if (!lead) return { ok: false, error: "الطلب غير موجود أو لا تملك صلاحية تعديله." };
  if (lead.closedAt) return { ok: false, error: "لا يمكن تحويل صفقة مغلقة." };
  if (!lead.agentId) return { ok: false, error: "الطلب غير مُسند. استخدم إعادة الإسناد من صفحة الطلب." };
  if (p.data.toUserId === lead.agentId) return { ok: false, error: "الصفقة لدى هذا الموظف أصلاً." };

  const target = await prisma.user.findFirst({ where: { id: p.data.toUserId, ...eligibleWhere(a, lead.track) }, select: { id: true, name: true } });
  if (!target) return { ok: false, error: "الموظف المختار لا يعمل على هذا المسار." };
  if (await prisma.dealTransfer.findFirst({ where: { leadId: lead.id, status: "PENDING" }, select: { id: true } })) {
    return { ok: false, error: "يوجد طلب تحويل بانتظار الموافقة لهذه الصفقة." };
  }

  const t = await prisma.dealTransfer.create({
    data: { agencyId: a, leadId: lead.id, fromUserId: lead.agentId, toUserId: target.id, requestedById: user.id, note: p.data.note },
  });
  await notifyRoles(
    a,
    MANAGERS,
    {
      type: "DEAL_TRANSFER_REQUEST",
      title: `طلب تحويل صفقة: ${lead.client.name}`,
      body: `${user.name}: من ${lead.agent?.name ?? ""} إلى ${target.name}${t.note ? `. ${t.note}` : ""}`,
      link: "/app/transfers",
      entityType: "transfer",
      entityId: t.id,
    },
    user.id,
  );
  refresh();
  return { ok: true, message: "أُرسل طلب التحويل للإدارة" };
}

async function loadPending(agencyId: string, transferId: string) {
  return prisma.dealTransfer.findFirst({
    where: { id: transferId, agencyId, status: "PENDING" },
    include: { lead: { select: { id: true, track: true, clientId: true, agentId: true, closedAt: true, client: { select: { name: true } } } }, fromUser: { select: { name: true } }, toUser: { select: { name: true } } },
  });
}

export async function approveTransfer(transferId: string, form: FormData): Promise<Result> {
  const user = await requireAgency(MANAGERS);
  const p = z.object({ transferId: id, note }).safeParse({ transferId, ...Object.fromEntries(form) });
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const t = await loadPending(user.agencyId, p.data.transferId);
  if (!t) return { ok: false, error: "الطلب غير موجود أو حُسم مسبقاً." };
  if (!allowedTracks(user.role).includes(t.lead.track)) return { ok: false, error: "لا تملك صلاحية على هذا المسار." };
  if (t.lead.closedAt) return { ok: false, error: "الصفقة أُغلقت بعد تقديم الطلب. ارفضه أو ألغه." };
  // The target may have been deactivated or changed role since the request.
  const target = await prisma.user.findFirst({ where: { id: t.toUserId, ...eligibleWhere(user.agencyId, t.lead.track) }, select: { id: true } });
  if (!target) return { ok: false, error: "الموظف المستلم لم يعد مؤهلاً لهذا المسار." };

  const now = new Date();
  const res = await prisma.$transaction(async (tx) => {
    const claimed = await tx.dealTransfer.updateMany({
      where: { id: t.id, status: "PENDING" },
      data: { status: "APPROVED", decidedById: user.id, decidedAt: now, decisionNote: p.data.note },
    });
    if (!claimed.count) return false;
    await tx.lead.update({ where: { id: t.lead.id }, data: { agentId: t.toUserId, assignedAt: now } });
    await tx.leadReassignment.create({ data: { agencyId: user.agencyId, leadId: t.lead.id, fromUserId: t.fromUserId, toUserId: t.toUserId, reason: "MANUAL" } });
    await tx.activity.create({
      data: {
        agencyId: user.agencyId,
        leadId: t.lead.id,
        clientId: t.lead.clientId,
        authorId: user.id,
        type: "ASSIGNMENT",
        body: `حُوّلت الصفقة من ${t.fromUser.name} إلى ${t.toUser.name} بموافقة الإدارة${p.data.note ? `. ${p.data.note}` : ""}`,
      },
    });
    return true;
  });
  if (!res) return { ok: false, error: "حُسم الطلب مسبقاً." };

  await markRequestRead(t.id);
  const link = `/app/pipeline/${trackSlug(t.lead.track)}`;
  const body = `من ${t.fromUser.name} إلى ${t.toUser.name}`;
  await notify(user.agencyId, [t.toUserId].filter((x) => x !== user.id), { type: "DEAL_TRANSFERRED", title: `حُوّلت إليك صفقة: ${t.lead.client.name}`, body, link, entityType: "lead", entityId: t.lead.id });
  await notify(user.agencyId, [t.fromUserId, t.requestedById].filter((x) => x !== user.id && x !== t.toUserId), {
    type: "DEAL_TRANSFERRED",
    title: `تمت الموافقة على تحويل صفقة: ${t.lead.client.name}`,
    body,
    link,
    entityType: "lead",
    entityId: t.lead.id,
  });
  refresh();
  revalidatePath(`/app/leads/${t.lead.id}`);
  return { ok: true, message: "تمت الموافقة وحُوّلت الصفقة" };
}

export async function rejectTransfer(transferId: string, form: FormData): Promise<Result> {
  const user = await requireAgency(MANAGERS);
  const p = z.object({ transferId: id, note }).safeParse({ transferId, ...Object.fromEntries(form) });
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const t = await loadPending(user.agencyId, p.data.transferId);
  if (!t) return { ok: false, error: "الطلب غير موجود أو حُسم مسبقاً." };
  if (!allowedTracks(user.role).includes(t.lead.track)) return { ok: false, error: "لا تملك صلاحية على هذا المسار." };
  const r = await prisma.dealTransfer.updateMany({
    where: { id: t.id, status: "PENDING" },
    data: { status: "REJECTED", decidedById: user.id, decidedAt: new Date(), decisionNote: p.data.note },
  });
  if (!r.count) return { ok: false, error: "حُسم الطلب مسبقاً." };
  await markRequestRead(t.id);
  if (t.requestedById !== user.id) {
    await notify(user.agencyId, [t.requestedById], {
      type: "DEAL_TRANSFERRED",
      title: `رُفض طلب تحويل صفقة: ${t.lead.client.name}`,
      body: p.data.note ?? undefined,
      link: `/app/pipeline/${trackSlug(t.lead.track)}`,
      entityType: "lead",
      entityId: t.lead.id,
    });
  }
  refresh();
  return { ok: true, message: "رُفض الطلب" };
}

/** The requester, or any manager, withdraws a pending request. */
export async function cancelTransfer(transferId: string): Promise<Result> {
  const user = await requireAgency(CRM);
  if (!id.safeParse(transferId).success) return { ok: false, error: "طلب غير صالح" };
  const t = await loadPending(user.agencyId, transferId);
  if (!t) return { ok: false, error: "الطلب غير موجود أو حُسم مسبقاً." };
  if (t.requestedById !== user.id && !isManager(user.role)) return { ok: false, error: "يلغي الطلبَ مقدّمُه أو المدير فقط." };
  await prisma.dealTransfer.updateMany({ where: { id: t.id, status: "PENDING" }, data: { status: "CANCELLED", decidedById: user.id, decidedAt: new Date() } });
  await markRequestRead(t.id);
  refresh();
  return { ok: true, message: "أُلغي طلب التحويل" };
}
