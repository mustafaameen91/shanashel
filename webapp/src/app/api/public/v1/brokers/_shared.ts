import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { abs, PUBLIC_LISTING } from "@/lib/mobile-serializers";

// A "broker" is an agency's sales/rental agent. The schema has no per-agent listing link or
// ratings, so listings = the agent's agency's public listings and rating/reviews are 0
// (kept for old app builds; the app hides them).
export const BROKER_WHERE = {
  role: { in: ["AGENT", "RENTAL_AGENT"] },
  isActive: true,
  canLogin: true,
  agency: { is: { status: "ACCEPTED" } },
} satisfies Prisma.UserWhereInput;

export const brokerSelect = { id: true, name: true, agencyId: true, agency: { select: { nameAr: true, logoUrl: true } } } satisfies Prisma.UserSelect;
type BrokerRow = Prisma.UserGetPayload<{ select: typeof brokerSelect }>;

/** Serialize agents with real counts: agency public listings, won deals per agent. */
export async function toBrokers(rows: BrokerRow[], origin: string) {
  const agencyIds = [...new Set(rows.map((r) => r.agencyId!))];
  const [listings, deals] = await Promise.all([
    prisma.listing.groupBy({ by: ["agencyId"], where: { ...PUBLIC_LISTING, agencyId: { in: agencyIds } }, _count: { _all: true } }),
    prisma.lead.groupBy({ by: ["agentId"], where: { agentId: { in: rows.map((r) => r.id) }, stage: { isWon: true } }, _count: { _all: true } }),
  ]);
  const lc = new Map(listings.map((l) => [l.agencyId, l._count._all]));
  const dc = new Map(deals.map((d) => [d.agentId, d._count._all]));
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    agencyId: r.agencyId,
    agencyAr: r.agency?.nameAr ?? "",
    imageUrl: abs(origin, r.agency?.logoUrl ?? "/icons/icon-192.png"),
    rating: 0,
    reviews: 0,
    listings: lc.get(r.agencyId!) ?? 0,
    deals: dc.get(r.id) ?? 0,
    isSuperAgent: false,
  }));
}
