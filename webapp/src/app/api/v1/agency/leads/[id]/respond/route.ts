import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { markLeadResponded } from "@/lib/leads";
import { moveLeadToStage } from "@/lib/pipeline";
import { findLead, ok, staffRoute, toLead } from "@/lib/mobile-agency";

// POST /api/v1/agency/leads/:id/respond — "I contacted the client" (web markResponded): logs a CALL,
// records the immutable first-response time once, and (old app behaviour) moves the lead off the
// entry stage to the next working stage of its track. Repeat calls are a no-op returning the lead.
export const POST = staffRoute<{ id: string }>(async (_req, user, { id }) => {
  const lead = await findLead(user, id);
  if (!lead) return fail(404, "lead_not_found");
  if (!lead.respondedAt) {
    await prisma.activity.create({
      data: { agencyId: user.agencyId, leadId: lead.id, clientId: lead.clientId, authorId: user.id, type: "CALL", body: "تم التواصل مع العميل." },
    });
    await prisma.lead.updateMany({ where: { id: lead.id, agencyId: user.agencyId }, data: { lastActionAt: new Date() } });
    await markLeadResponded(user.agencyId, lead.id, user.id);
    if (lead.stage.isDefault) {
      const next = await prisma.leadStage.findFirst({
        where: { agencyId: user.agencyId, track: lead.track, sort: { gt: lead.stage.sort }, isWon: false, isLost: false },
        orderBy: { sort: "asc" },
        select: { id: true },
      });
      if (next) await moveLeadToStage(user, lead.id, next.id);
    }
  }
  const fresh = await findLead(user, lead.id);
  return ok(toLead(fresh ?? lead));
});
