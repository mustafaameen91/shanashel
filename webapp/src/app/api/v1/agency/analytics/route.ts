import { prisma } from "@/lib/db";
import { leadScope, ok, staffRoute, viewingScope } from "@/lib/mobile-agency";

// GET /api/v1/agency/analytics — performance report (old shape). Leads/viewings are scoped
// like their lists (agents: own); views and top listings are agency-wide.
export const GET = staffRoute(async (_req, user) => {
  const a = user.agencyId;
  const ls = leadScope(user);
  const vs = viewingScope(user);
  const [viewsAgg, byChannel, leadsTotal, byStatus, viewingsTotal, avg, top] = await Promise.all([
    prisma.listing.aggregate({ where: { agencyId: a }, _sum: { viewsCount: true } }),
    prisma.lead.groupBy({ by: ["channel"], where: ls, _count: { _all: true } }),
    prisma.lead.count({ where: ls }),
    prisma.viewing.groupBy({ by: ["status"], where: vs, _count: { _all: true } }),
    prisma.viewing.count({ where: vs }),
    prisma.lead.aggregate({ where: { ...ls, responseTimeSeconds: { not: null } }, _avg: { responseTimeSeconds: true } }),
    prisma.listing.findMany({
      where: { agencyId: a },
      orderBy: { viewsCount: "desc" },
      take: 5,
      select: { id: true, titleAr: true, viewsCount: true, _count: { select: { leads: true } } },
    }),
  ]);
  const views = viewsAgg._sum.viewsCount ?? 0;
  const channel = (c: "CALL" | "WHATSAPP" | "MESSAGE") => byChannel.find((r) => r.channel === c)?._count._all ?? 0;
  const statuses: Record<string, number> = {};
  for (const r of byStatus) statuses[r.status.toLowerCase()] = r._count._all;
  const avgS = avg._avg.responseTimeSeconds;
  return ok({
    views,
    leads: { total: leadsTotal, call: channel("CALL"), whatsapp: channel("WHATSAPP"), message: channel("MESSAGE") },
    viewings: { total: viewingsTotal, byStatus: statuses },
    avgResponseSeconds: avgS == null ? null : Math.round(avgS),
    conversion: {
      viewsToLeadsPct: views > 0 ? Math.round((leadsTotal / views) * 100) : 0,
      leadsToViewingsPct: leadsTotal > 0 ? Math.round((viewingsTotal / leadsTotal) * 100) : 0,
    },
    topListings: top.map((l) => ({ id: l.id, titleAr: l.titleAr, views: l.viewsCount, leads: l._count.leads })),
  });
});
