import type { EnquiryChannel, ViewingStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { isoDay } from "@/lib/format";
import { channelLabel, viewingStatusLabel } from "@/lib/labels";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** from/to (YYYY-MM-DD, inclusive) from the query; default = last 30 days. */
export function parseRange(sp: Record<string, string | string[] | undefined>) {
  const pick = (k: string) => (typeof sp[k] === "string" && DAY.test(sp[k] as string) ? (sp[k] as string) : null);
  const to = pick("to") ?? isoDay(new Date());
  const from = pick("from") ?? isoDay(new Date(Date.now() - 29 * 864e5));
  const [a, b] = from <= to ? [from, to] : [to, from];
  return { from: a, to: b, gte: new Date(`${a}T00:00:00`), lt: new Date(new Date(`${b}T00:00:00`).getTime() + 864e5) };
}

export async function platformReport(range: { gte: Date; lt: Date }) {
  const createdAt = { gte: range.gte, lt: range.lt };
  const [views, listings, agencies, leadsByChannel, viewingsByStatus, leadsByAgency] = await Promise.all([
    prisma.listing.aggregate({ _sum: { viewsCount: true } }),
    prisma.listing.count({ where: { status: { not: "ARCHIVED" } } }),
    prisma.agency.count({ where: { status: "ACCEPTED" } }),
    prisma.lead.groupBy({ by: ["channel"], where: { createdAt }, _count: true }),
    prisma.viewing.groupBy({ by: ["status"], where: { createdAt }, _count: true }),
    prisma.lead.groupBy({ by: ["agencyId"], where: { createdAt }, _count: true, orderBy: { _count: { agencyId: "desc" } }, take: 5 }),
  ]);
  const names = await prisma.agency.findMany({ where: { id: { in: leadsByAgency.map((g) => g.agencyId) } }, select: { id: true, nameAr: true } });

  const totalViews = views._sum.viewsCount ?? 0;
  const leads = leadsByChannel.reduce((n, g) => n + g._count, 0);
  const viewings = viewingsByStatus.reduce((n, g) => n + g._count, 0);
  const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0);

  return {
    totalViews,
    listings,
    agencies,
    leads,
    viewings,
    viewsToLeadsPct: pct(leads, totalViews),
    leadsToViewingsPct: pct(viewings, leads),
    byChannel: [
      ...(Object.keys(channelLabel) as EnquiryChannel[]).map((c) => ({ label: channelLabel[c], n: leadsByChannel.find((g) => g.channel === c)?._count ?? 0 })),
      { label: "بدون قناة", n: leadsByChannel.find((g) => g.channel === null)?._count ?? 0 },
    ],
    byStatus: (Object.keys(viewingStatusLabel) as ViewingStatus[]).map((s) => ({ label: viewingStatusLabel[s], n: viewingsByStatus.find((g) => g.status === s)?._count ?? 0 })),
    topAgencies: leadsByAgency.map((g) => ({ id: g.agencyId, nameAr: names.find((a) => a.id === g.agencyId)?.nameAr ?? "شركة", leads: g._count })),
  };
}
