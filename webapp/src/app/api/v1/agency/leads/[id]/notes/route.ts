import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { activityInclude, findLead, ok, parseBody, staffRoute, toNote } from "@/lib/mobile-agency";

const schema = z.object({ body: z.string().trim().min(1).max(2000) });

// POST /api/v1/agency/leads/:id/notes — a NOTE activity on the lead's timeline.
export const POST = staffRoute<{ id: string }>(async (req, user, { id }) => {
  const lead = await findLead(user, id);
  if (!lead) return fail(404, "lead_not_found");
  const { body } = await parseBody(req, schema);
  const act = await prisma.activity.create({
    data: { agencyId: user.agencyId, leadId: lead.id, clientId: lead.clientId, authorId: user.id, type: "NOTE", body },
    include: activityInclude,
  });
  await prisma.lead.updateMany({ where: { id: lead.id, agencyId: user.agencyId }, data: { lastActionAt: new Date() } });
  return ok(toNote(act), 201);
});
