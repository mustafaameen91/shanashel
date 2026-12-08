import { prisma } from "@/lib/db";
import { leadScope, needsConfirmWhere, ok, staffRoute } from "@/lib/mobile-agency";

// GET /api/v1/agency/stats — home scorecard. Lead numbers are scoped like the lead list
// (agents: own leads on their track); listing numbers are agency-wide.
export const GET = staffRoute(async (_req, user) => {
  const a = user.agencyId;
  const scope = leadScope(user);
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const [leadsToday, newLeads, avg, activeListings, verified, needsVerification, stale, overdueSla, overdueFollowups] = await Promise.all([
    prisma.lead.count({ where: { ...scope, createdAt: { gte: startOfToday } } }),
    prisma.lead.count({ where: { ...scope, respondedAt: null, closedAt: null } }),
    prisma.lead.aggregate({ where: { ...scope, responseTimeSeconds: { not: null } }, _avg: { responseTimeSeconds: true } }),
    prisma.listing.count({ where: { agencyId: a, status: "AVAILABLE" } }),
    prisma.listing.count({ where: { agencyId: a, isVerified: true, status: { not: "ARCHIVED" } } }),
    prisma.listing.count({ where: { agencyId: a, isVerified: false, status: { not: "ARCHIVED" }, verifications: { none: { status: "PENDING" } } } }),
    prisma.listing.count({ where: { agencyId: a, ...needsConfirmWhere() } }),
    prisma.lead.count({ where: { ...scope, respondedAt: null, closedAt: null, slaDueAt: { lt: new Date() } } }),
    prisma.activity.count({ where: { agencyId: a, authorId: user.id, isDone: false, dueAt: { lt: new Date() } } }),
  ]);
  const avgS = avg._avg.responseTimeSeconds;
  return ok({
    leadsToday,
    newLeads,
    avgResponseSeconds: avgS == null ? null : Math.round(avgS),
    activeListings,
    verifiedListings: verified,
    needsVerification,
    staleListings: stale,
    overdueSlaLeads: overdueSla,
    overdueFollowups,
  });
});
