import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { isAgent, isManager } from "@/lib/session";
import { activityInclude, ok, staffRoute, toNote } from "@/lib/mobile-agency";

// GET /api/v1/agency/followups[?scope=mine|team][&userId=] — open follow-ups grouped like /app/followups.
// "team" (all authors, or one member via userId) is for managers; everyone else gets their own.
export const GET = staffRoute(async (req, user) => {
  const q = new URL(req.url).searchParams;
  const team = isManager(user.role) && q.get("scope") === "team";
  const member = team ? q.get("userId") : null;
  const where: Prisma.ActivityWhereInput = {
    agencyId: user.agencyId,
    dueAt: { not: null },
    isDone: false,
    ...(team ? (member ? { authorId: member } : {}) : { authorId: user.id }),
    // Agents never see follow-ups on leads that moved to someone else.
    ...(isAgent(user.role) ? { OR: [{ leadId: null }, { lead: { agentId: user.id } }] } : {}),
  };
  const rows = await prisma.activity.findMany({
    where,
    orderBy: { dueAt: "asc" },
    take: 300,
    include: {
      ...activityInclude,
      client: { select: { id: true, name: true, phone: true } },
      lead: { select: { id: true, track: true, client: { select: { id: true, name: true, phone: true } }, project: { select: { id: true, nameAr: true } } } },
    },
  });
  const now = new Date();
  const endToday = new Date(new Date().setHours(23, 59, 59, 999));
  const item = (a: (typeof rows)[number]) => ({ ...toNote(a), client: a.lead?.client ?? a.client, lead: a.lead ? { id: a.lead.id, track: a.lead.track, project: a.lead.project } : null });
  return ok({
    scope: team ? "team" : "mine",
    overdue: rows.filter((a) => a.dueAt! < now).map(item),
    today: rows.filter((a) => a.dueAt! >= now && a.dueAt! <= endToday).map(item),
    upcoming: rows.filter((a) => a.dueAt! > endToday).map(item),
  });
});
