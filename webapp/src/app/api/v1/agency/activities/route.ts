import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { CONTACT_TYPES, markLeadResponded, syncNextAction } from "@/lib/leads";
import { isAgent } from "@/lib/session";
import { activityInclude, leadScope, ok, parseBody, staffRoute, toNote } from "@/lib/mobile-agency";

const schema = z.object({
  leadId: z.string().min(1).optional(),
  clientId: z.string().min(1).optional(),
  type: z.enum(["NOTE", "CALL", "WHATSAPP", "VIEWING", "MEETING", "OTHER"]),
  body: z.string().trim().min(2, "اكتب تفاصيل النشاط").max(5000, "النص طويل"),
  dueAt: z.string().datetime().nullable().optional(),
});

// POST /api/v1/agency/activities — log an activity on a lead or client; dueAt makes it a follow-up
// (web addActivity: a real contact without dueAt records the first response).
export const POST = staffRoute(async (req, user) => {
  const b = await parseBody(req, schema);
  const a = user.agencyId;
  let leadId: string | null = null;
  let clientId: string | null = null;
  if (b.leadId) {
    const lead = await prisma.lead.findFirst({ where: { id: b.leadId, ...leadScope(user) }, select: { id: true, clientId: true } });
    if (!lead) return fail(404, "lead_not_found");
    leadId = lead.id;
    clientId = lead.clientId;
  } else if (b.clientId) {
    const c = await prisma.client.findFirst({
      where: { id: b.clientId, agencyId: a, ...(isAgent(user.role) ? { leads: { some: { agentId: user.id } } } : {}) },
      select: { id: true },
    });
    if (!c) return fail(404, "client_not_found");
    clientId = c.id;
  } else return fail(400, "invalid_body", "حدّد الطلب أو العميل");

  const dueAt = b.dueAt ? new Date(b.dueAt) : null;
  const act = await prisma.activity.create({ data: { agencyId: a, leadId, clientId, authorId: user.id, type: b.type, body: b.body, dueAt }, include: activityInclude });
  if (leadId) {
    await prisma.lead.updateMany({ where: { id: leadId, agencyId: a }, data: { lastActionAt: new Date() } });
    if (!dueAt && (CONTACT_TYPES as readonly string[]).includes(b.type)) await markLeadResponded(a, leadId, user.id);
    if (dueAt) await syncNextAction(a, leadId);
  }
  return ok(toNote(act), 201);
});
