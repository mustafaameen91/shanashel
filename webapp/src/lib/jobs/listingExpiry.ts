// Daily: listings whose availability was not confirmed for 14 days become EXPIRED and leave the
// marketplace. Sold/rented/archived/draft (and already expired) listings are never touched.
// Must not import server-only modules (runs from instrumentation via node-cron).
import { prisma } from "../db";
import { notifyRoles } from "../notify";

export const LISTING_EXPIRE_DAYS = 14;

export async function runListingExpiry(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - LISTING_EXPIRE_DAYS * 86_400_000);
  const stale = await prisma.listing.findMany({
    where: {
      status: { in: ["AVAILABLE", "RESERVED"] },
      OR: [{ availabilityConfirmedAt: { lt: cutoff } }, { availabilityConfirmedAt: null, createdAt: { lt: cutoff } }],
    },
    select: { id: true, agencyId: true },
  });
  if (!stale.length) return 0;
  await prisma.listing.updateMany({ where: { id: { in: stale.map((l) => l.id) } }, data: { status: "EXPIRED" } });

  // One summary per agency to the people who manage listings.
  const perAgency = new Map<string, number>();
  for (const l of stale) perAgency.set(l.agencyId, (perAgency.get(l.agencyId) ?? 0) + 1);
  for (const [agencyId, n] of perAgency) {
    await notifyRoles(agencyId, ["AGENCY_OWNER", "MANAGER"], {
      type: "SYSTEM",
      title: n === 1 ? "انتهى إعلان لعدم تأكيد توفّره" : `انتهى ${n} إعلانات لعدم تأكيد توفّرها`,
      body: `لم يُؤكَّد التوفّر خلال ${LISTING_EXPIRE_DAYS} يوماً. أكّد التوفّر لإعادة النشر.`,
      link: "/app/listings?status=EXPIRED",
    });
  }
  return stale.length;
}
