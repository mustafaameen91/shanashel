import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { CAN_WORK, canWorkTrack, reassignLead, syncNextAction } from "@/lib/leads";
import { moveLeadToStage } from "@/lib/pipeline";
import { isManager } from "@/lib/session";
import { activityInclude, findLead, ok, parseBody, staffRoute, toLead, toNote } from "@/lib/mobile-agency";

type P = { id: string };

// GET /api/v1/agency/leads/:id — the lead plus its timeline (Activity rows, old "notes" shape).
export const GET = staffRoute<P>(async (_req, user, { id }) => {
  const lead = await findLead(user, id);
  if (!lead) return fail(404, "lead_not_found");
  const acts = await prisma.activity.findMany({ where: { agencyId: user.agencyId, leadId: lead.id }, orderBy: { createdAt: "desc" }, include: activityInclude, take: 200 });
  return ok({ ...toLead(lead), notes: acts.map(toNote) });
});

const schema = z.object({
  stageId: z.string().min(1).optional(),
  lostReason: z.string().trim().max(190).optional(),
  // "auto" = next in turn (round-robin); null = unassign. Managers only.
  assignedAgentId: z.string().min(1).nullable().optional(),
  nextActionAt: z.string().datetime().nullable().optional(),
  nextActionNote: z.string().trim().max(1000).nullable().optional(),
  stars: z.number().int().min(0).max(3).optional(),
  valueIqd: z.number().int().min(0).nullable().optional(),
  expectedClose: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

// PATCH /api/v1/agency/leads/:id — move stage, (re)assign, set/clear follow-up, edit deal fields.
export const PATCH = staffRoute<P>(async (req, user, { id }) => {
  const lead = await findLead(user, id);
  if (!lead) return fail(404, "lead_not_found");
  const b = await parseBody(req, schema);
  const a = user.agencyId;

  if (b.stageId !== undefined && b.stageId !== lead.stageId) {
    const r = await moveLeadToStage(user, lead.id, b.stageId, { lostReason: b.lostReason });
    if (!r.ok) return fail(400, r.error.includes("سبب") ? "lost_reason_required" : "invalid_stage", r.error);
  }

  if (b.assignedAgentId !== undefined && b.assignedAgentId !== lead.agentId) {
    if (!isManager(user.role)) return fail(403, "managers_only", "إعادة الإسناد للمدير فقط. اطلب تحويلاً من المدير.");
    if (b.assignedAgentId === null) {
      await prisma.lead.updateMany({ where: { id: lead.id, agencyId: a }, data: { agentId: null } });
    } else {
      let toUserId: string | undefined;
      if (b.assignedAgentId !== "auto") {
        const named = await prisma.user.findFirst({ where: { id: b.assignedAgentId, agencyId: a, ...CAN_WORK }, select: { id: true, role: true } });
        if (!named || !canWorkTrack(named.role, lead.track)) return fail(400, "invalid_agent", "الموظف المختار لا يعمل على هذا المسار");
        toUserId = named.id;
      }
      const r = await reassignLead(a, lead.id, "MANUAL", { toUserId, byUserId: user.id });
      if (!r) return fail(409, "no_eligible_agent", "لا يوجد موظف آخر متاح لهذا المسار");
    }
  }

  // Follow-ups are Activity rows with dueAt; Lead.nextActionAt mirrors the nearest open one.
  if (b.nextActionAt) {
    await prisma.activity.create({
      data: { agencyId: a, leadId: lead.id, clientId: lead.clientId, authorId: user.id, type: "OTHER", body: b.nextActionNote || "متابعة", dueAt: new Date(b.nextActionAt) },
    });
    await syncNextAction(a, lead.id);
  } else if (b.nextActionAt === null) {
    // Clearing the reminder = marking the open follow-ups done (own ones; managers any).
    await prisma.activity.updateMany({
      where: { agencyId: a, leadId: lead.id, isDone: false, dueAt: { not: null }, ...(isManager(user.role) ? {} : { authorId: user.id }) },
      data: { isDone: true, doneAt: new Date() },
    });
    await syncNextAction(a, lead.id);
  }

  if (b.stars !== undefined || b.valueIqd !== undefined || b.expectedClose !== undefined) {
    await prisma.lead.updateMany({
      where: { id: lead.id, agencyId: a },
      data: {
        stars: b.stars,
        valueIqd: b.valueIqd === undefined ? undefined : b.valueIqd === null ? null : BigInt(b.valueIqd),
        expectedClose: b.expectedClose === undefined ? undefined : b.expectedClose ? new Date(b.expectedClose) : null,
      },
    });
  }

  const fresh = await findLead(user, lead.id);
  return ok(toLead(fresh ?? lead));
});
