import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { isAgent } from "@/lib/session";
import { activityInclude, leadInclude, leadScope, ok, staffRoute, toLead, toNote, toViewing, viewingInclude, viewingScope } from "@/lib/mobile-agency";

// GET /api/v1/agency/clients/:id — client card, their (visible) leads, viewings and timeline.
export const GET = staffRoute<{ id: string }>(async (_req, user, { id }) => {
  const own = isAgent(user.role);
  const c = await prisma.client.findFirst({
    where: { id, agencyId: user.agencyId, ...(own ? { leads: { some: { agentId: user.id } } } : {}) },
    include: { tags: { select: { id: true, name: true, color: true } } },
  });
  if (!c) return fail(404, "client_not_found");
  const [leads, viewings, acts] = await Promise.all([
    prisma.lead.findMany({ where: { ...leadScope(user), clientId: c.id }, orderBy: { createdAt: "desc" }, include: leadInclude }),
    prisma.viewing.findMany({ where: { ...viewingScope(user), clientId: c.id }, orderBy: { scheduledAt: "desc" }, include: viewingInclude, take: 50 }),
    prisma.activity.findMany({
      where: { agencyId: user.agencyId, clientId: c.id, ...(own ? { OR: [{ leadId: null }, { lead: { agentId: user.id } }] } : {}) },
      orderBy: { createdAt: "desc" },
      include: activityInclude,
      take: 200,
    }),
  ]);
  return ok({
    id: c.id,
    name: c.name,
    phone: c.phone,
    altPhone: c.altPhone,
    email: c.email,
    address: c.address,
    notes: c.notes,
    tags: c.tags,
    createdAtMillis: c.createdAt.getTime(),
    leads: leads.map(toLead),
    viewings: viewings.map(toViewing),
    activities: acts.map(toNote),
  });
});
