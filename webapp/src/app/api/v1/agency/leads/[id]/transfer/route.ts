import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { notifyRoles } from "@/lib/notify";
import { eligibleWhere, pipelineScope } from "@/lib/pipeline";
import { MANAGERS } from "@/lib/session";
import { ok, parseBody, staffRoute } from "@/lib/mobile-agency";

const schema = z.object({
  toUserId: z.string().min(1, "اختر الموظف"),
  note: z.string().trim().max(1000, "الملاحظة طويلة").optional().transform((v) => v || null),
});

// POST /api/v1/agency/leads/:id/transfer {toUserId, note?} — four-eyes transfer request (web requestTransfer):
// the lead stays with its agent until a manager approves. One PENDING per lead; target must work the track.
export const POST = staffRoute<{ id: string }>(async (req, user, { id }) => {
  const b = await parseBody(req, schema);
  const a = user.agencyId;
  const lead = await prisma.lead.findFirst({ where: { id, ...pipelineScope(user) }, include: { client: { select: { name: true } }, agent: { select: { name: true } } } });
  if (!lead) return fail(404, "lead_not_found", "الطلب غير موجود أو لا تملك صلاحية تعديله.");
  if (lead.closedAt) return fail(409, "lead_closed", "لا يمكن تحويل صفقة مغلقة.");
  if (!lead.agentId) return fail(409, "lead_unassigned", "الطلب غير مُسند. استخدم إعادة الإسناد من صفحة الطلب.");
  if (b.toUserId === lead.agentId) return fail(409, "same_agent", "الصفقة لدى هذا الموظف أصلاً.");
  const target = await prisma.user.findFirst({ where: { id: b.toUserId, ...eligibleWhere(a, lead.track) }, select: { id: true, name: true } });
  if (!target) return fail(400, "invalid_agent", "الموظف المختار لا يعمل على هذا المسار.");
  if (await prisma.dealTransfer.findFirst({ where: { leadId: lead.id, status: "PENDING" }, select: { id: true } })) {
    return fail(409, "transfer_pending", "يوجد طلب تحويل بانتظار الموافقة لهذه الصفقة.");
  }
  const t = await prisma.dealTransfer.create({
    data: { agencyId: a, leadId: lead.id, fromUserId: lead.agentId, toUserId: target.id, requestedById: user.id, note: b.note },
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
  return ok({ id: t.id, message: "أُرسل طلب التحويل للإدارة" }, 201);
});
