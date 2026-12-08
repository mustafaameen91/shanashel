import { prisma } from "@/lib/db";
import { isAgent, isCrm, isFinance } from "@/lib/session";
import { apiAgencyUser, unauthorized } from "../../_lib/auth";

/** Counters for the shell: bell, draft sales, overdue follow-ups, overdue SLA leads (same scopes as the side nav). */
export async function GET() {
  const user = await apiAgencyUser();
  if (!user) return unauthorized();
  const a = user.agencyId;
  const now = new Date();
  const own = isAgent(user.role);
  const [unread, draftSales, overdueFollowups, overdueLeads] = await Promise.all([
    prisma.notification.count({ where: { userId: user.id, isRead: false } }),
    isFinance(user.role) ? prisma.sale.count({ where: { agencyId: a, status: "DRAFT" } }) : 0,
    isCrm(user.role) ? prisma.activity.count({ where: { agencyId: a, ...(own ? { authorId: user.id } : {}), isDone: false, dueAt: { lt: now } } }) : 0,
    isCrm(user.role) ? prisma.lead.count({ where: { agencyId: a, ...(own ? { agentId: user.id } : {}), respondedAt: null, closedAt: null, slaDueAt: { lt: now } } }) : 0,
  ]);
  return Response.json({ unread, draftSales, overdueFollowups, overdueLeads }, { headers: { "cache-control": "no-store" } });
}
