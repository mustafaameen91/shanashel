import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { notify } from "@/lib/notify";
import { eligibleWhere, trackSlug } from "@/lib/pipeline";
import { MANAGERS, allowedTracks } from "@/lib/session";
import { loadPendingTransfer, markTransferRequestRead, ok, parseBody, staffRoute, transferNote } from "@/lib/mobile-agency";

// POST /api/v1/agency/transfers/:id/approve {note?} — managers (web approveTransfer): re-checks the
// lead is open and the target still eligible, then moves the lead in one claimed transaction.
export const POST = staffRoute<{ id: string }>(async (req, user, { id }) => {
  const { note } = await parseBody(req, transferNote);
  const t = await loadPendingTransfer(user.agencyId, id);
  if (!t) return fail(404, "transfer_not_found", "الطلب غير موجود أو حُسم مسبقاً.");
  if (!allowedTracks(user.role).includes(t.lead.track)) return fail(403, "track_forbidden", "لا تملك صلاحية على هذا المسار.");
  if (t.lead.closedAt) return fail(409, "lead_closed", "الصفقة أُغلقت بعد تقديم الطلب. ارفضه أو ألغه.");
  const target = await prisma.user.findFirst({ where: { id: t.toUserId, ...eligibleWhere(user.agencyId, t.lead.track) }, select: { id: true } });
  if (!target) return fail(409, "target_ineligible", "الموظف المستلم لم يعد مؤهلاً لهذا المسار.");

  const now = new Date();
  const claimed = await prisma.$transaction(async (tx) => {
    const c = await tx.dealTransfer.updateMany({ where: { id: t.id, status: "PENDING" }, data: { status: "APPROVED", decidedById: user.id, decidedAt: now, decisionNote: note } });
    if (!c.count) return false;
    await tx.lead.update({ where: { id: t.lead.id }, data: { agentId: t.toUserId, assignedAt: now } });
    await tx.leadReassignment.create({ data: { agencyId: user.agencyId, leadId: t.lead.id, fromUserId: t.fromUserId, toUserId: t.toUserId, reason: "MANUAL" } });
    await tx.activity.create({
      data: {
        agencyId: user.agencyId, leadId: t.lead.id, clientId: t.lead.clientId, authorId: user.id, type: "ASSIGNMENT",
        body: `حُوّلت الصفقة من ${t.fromUser.name} إلى ${t.toUser.name} بموافقة الإدارة${note ? `. ${note}` : ""}`,
      },
    });
    return true;
  });
  if (!claimed) return fail(409, "already_decided", "حُسم الطلب مسبقاً.");

  await markTransferRequestRead(t.id);
  const link = `/app/pipeline/${trackSlug(t.lead.track)}`;
  const body = `من ${t.fromUser.name} إلى ${t.toUser.name}`;
  await notify(user.agencyId, [t.toUserId].filter((x) => x !== user.id), { type: "DEAL_TRANSFERRED", title: `حُوّلت إليك صفقة: ${t.lead.client.name}`, body, link, entityType: "lead", entityId: t.lead.id });
  await notify(user.agencyId, [t.fromUserId, t.requestedById].filter((x) => x !== user.id && x !== t.toUserId), {
    type: "DEAL_TRANSFERRED", title: `تمت الموافقة على تحويل صفقة: ${t.lead.client.name}`, body, link, entityType: "lead", entityId: t.lead.id,
  });
  return ok({ ok: true, message: "تمت الموافقة وحُوّلت الصفقة" });
}, MANAGERS);
