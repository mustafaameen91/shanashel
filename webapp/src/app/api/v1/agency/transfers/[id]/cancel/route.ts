import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { isManager } from "@/lib/session";
import { loadPendingTransfer, markTransferRequestRead, ok, staffRoute } from "@/lib/mobile-agency";

// POST /api/v1/agency/transfers/:id/cancel — the requester, or any manager, withdraws a pending request.
export const POST = staffRoute<{ id: string }>(async (_req, user, { id }) => {
  const t = await loadPendingTransfer(user.agencyId, id);
  if (!t) return fail(404, "transfer_not_found", "الطلب غير موجود أو حُسم مسبقاً.");
  if (t.requestedById !== user.id && !isManager(user.role)) return fail(403, "forbidden", "يلغي الطلبَ مقدّمُه أو المدير فقط.");
  await prisma.dealTransfer.updateMany({ where: { id: t.id, status: "PENDING" }, data: { status: "CANCELLED", decidedById: user.id, decidedAt: new Date() } });
  await markTransferRequestRead(t.id);
  return ok({ ok: true, message: "أُلغي طلب التحويل" });
});
