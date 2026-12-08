import { prisma } from "@/lib/db";
import { isAgent, isFinance } from "@/lib/session";
import { leadScope, ok, staffRoute } from "@/lib/mobile-agency";

// GET /api/v1/agency/notifications/badges — same counters as the web bell (/api/notifications/badges),
// plus pendingViewings and newLeads for the app's tab badges.
export const GET = staffRoute(async (_req, user) => {
  const a = user.agencyId;
  const now = new Date();
  const own = isAgent(user.role);
  const [unread, draftSales, overdueFollowups, overdueLeads, newLeads, pendingViewings] = await Promise.all([
    prisma.notification.count({ where: { userId: user.id, isRead: false } }),
    isFinance(user.role) ? prisma.sale.count({ where: { agencyId: a, status: "DRAFT" } }) : 0,
    prisma.activity.count({ where: { agencyId: a, ...(own ? { authorId: user.id } : {}), isDone: false, dueAt: { lt: now } } }),
    prisma.lead.count({ where: { ...leadScope(user), respondedAt: null, closedAt: null, slaDueAt: { lt: now } } }),
    prisma.lead.count({ where: { ...leadScope(user), respondedAt: null, closedAt: null } }),
    prisma.viewing.count({ where: { agencyId: a, ...(own ? { agentId: user.id } : {}), status: "REQUESTED" } }),
  ]);
  return ok({ unread, draftSales, overdueFollowups, overdueLeads, newLeads, pendingViewings });
});
