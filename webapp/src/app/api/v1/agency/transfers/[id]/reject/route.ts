import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { notify } from "@/lib/notify";
import { trackSlug } from "@/lib/pipeline";
import { MANAGERS, allowedTracks } from "@/lib/session";
import { loadPendingTransfer, markTransferRequestRead, ok, parseBody, staffRoute, transferNote } from "@/lib/mobile-agency";

// POST /api/v1/agency/transfers/:id/reject {note?} — managers (web rejectTransfer); tells the requester.
export const POST = staffRoute<{ id: string }>(async (req, user, { id }) => {
  const { note } = await parseBody(req, transferNote);
  const t = await loadPendingTransfer(user.agencyId, id);
  if (!t) return fail(404, "transfer_not_found", "الطلب غير موجود أو حُسم مسبقاً.");
  if (!allowedTracks(user.role).includes(t.lead.track)) return fail(403, "track_forbidden", "لا تملك صلاحية على هذا المسار.");
  const r = await prisma.dealTransfer.updateMany({ where: { id: t.id, status: "PENDING" }, data: { status: "REJECTED", decidedById: user.id, decidedAt: new Date(), decisionNote: note } });
  if (!r.count) return fail(409, "already_decided", "حُسم الطلب مسبقاً.");
  await markTransferRequestRead(t.id);
  if (t.requestedById !== user.id) {
    await notify(user.agencyId, [t.requestedById], {
      type: "DEAL_TRANSFERRED", title: `رُفض طلب تحويل صفقة: ${t.lead.client.name}`, body: note ?? undefined,
      link: `/app/pipeline/${trackSlug(t.lead.track)}`, entityType: "lead", entityId: t.lead.id,
    });
  }
  return ok({ ok: true, message: "رُفض الطلب" });
}, MANAGERS);
