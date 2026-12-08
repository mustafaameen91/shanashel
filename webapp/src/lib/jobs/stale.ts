// Stale-deal alerts (hourly). Open leads whose current stage was entered more than 72h ago notify
// their agent and the managers once per stuck episode; moving the card clears staleNotifiedAt.
// No "server-only" imports here (runs from node-cron).
import { prisma } from "../db";
import { notify } from "../notify";

export const STALE_HOURS = 72;

export async function runStaleDeals(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - STALE_HOURS * 3_600_000);
  const leads = await prisma.lead.findMany({
    where: { closedAt: null, staleNotifiedAt: null, stageEnteredAt: { lt: cutoff }, stage: { isWon: false, isLost: false } },
    select: {
      id: true, agencyId: true, agentId: true, track: true, stageEnteredAt: true,
      client: { select: { name: true } },
      stage: { select: { name: true } },
    },
    take: 1000,
  });
  if (!leads.length) return 0;

  const agencyIds = [...new Set(leads.map((l) => l.agencyId))];
  const managers = await prisma.user.findMany({
    where: { agencyId: { in: agencyIds }, role: { in: ["AGENCY_OWNER", "MANAGER"] }, isActive: true, canLogin: true },
    select: { id: true, agencyId: true },
  });

  for (const l of leads) {
    const days = Math.floor((now.getTime() - l.stageEnteredAt.getTime()) / 86_400_000);
    await notify(l.agencyId, [l.agentId, ...managers.filter((m) => m.agencyId === l.agencyId).map((m) => m.id)], {
      type: "DEAL_STALE",
      title: `صفقة متوقفة: ${l.client.name}`,
      body: `لم تتحرك من مرحلة «${l.stage.name}» منذ ${days} ${days <= 10 ? "أيام" : "يوماً"}`,
      link: `/app/pipeline/${l.track.toLowerCase()}`,
      entityType: "lead",
      entityId: l.id,
    });
    await prisma.lead.updateMany({ where: { id: l.id, staleNotifiedAt: null }, data: { staleNotifiedAt: now } });
  }
  return leads.length;
}
