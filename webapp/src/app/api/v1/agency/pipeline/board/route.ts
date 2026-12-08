import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { ensureDefaultStages } from "@/lib/pipeline";
import { isManager } from "@/lib/session";
import { colorHex, leadScope, ok, staffRoute, trackFor } from "@/lib/mobile-agency";

// Closed (won/lost) columns show only recent closes, like the web board.
const CLOSED_DAYS = 30;

// GET /api/v1/agency/pipeline/board?track=SALE|RENT — stages with their cards (web board fields).
export const GET = staffRoute(async (req, user) => {
  const track = trackFor(user, new URL(req.url).searchParams.get("track"));
  if (!track) return fail(403, "track_forbidden");
  const a = user.agencyId;
  const manager = isManager(user.role);
  await ensureDefaultStages(a);
  const since = new Date(Date.now() - CLOSED_DAYS * 86_400_000);
  const [stages, leads] = await Promise.all([
    prisma.leadStage.findMany({ where: { agencyId: a, track }, orderBy: { sort: "asc" } }),
    prisma.lead.findMany({
      where: { ...leadScope(user), track, OR: [{ stage: { isWon: false, isLost: false } }, { closedAt: { gte: since } }] },
      orderBy: [{ stars: "desc" }, { stageEnteredAt: "asc" }],
      include: {
        client: { select: { id: true, name: true, phone: true, tags: { select: { id: true, name: true, color: true }, orderBy: { name: "asc" } } } },
        agent: { select: { id: true, name: true } },
        listing: { select: { id: true, titleAr: true } },
        project: { select: { id: true, nameAr: true } },
        transfers: { where: { status: "PENDING" }, take: 1, select: { id: true, requestedById: true, toUser: { select: { name: true } } } },
      },
      take: 2000,
    }),
  ]);
  // Freshness = the client's latest real contact (system rows and stage moves don't count).
  const clientIds = [...new Set(leads.map((l) => l.clientId))];
  const [lastActs, overdue] = await Promise.all([
    prisma.activity.groupBy({
      by: ["clientId"],
      where: { agencyId: a, clientId: { in: clientIds }, type: { notIn: ["SYSTEM", "STAGE_CHANGE", "ASSIGNMENT"] } },
      _max: { createdAt: true },
    }),
    prisma.activity.groupBy({ by: ["leadId"], where: { agencyId: a, leadId: { in: leads.map((l) => l.id) }, isDone: false, dueAt: { lt: new Date() } }, _count: true }),
  ]);
  const lastAt = new Map(lastActs.map((x) => [x.clientId, x._max.createdAt]));
  const late = new Set(overdue.map((x) => x.leadId));
  const now = Date.now();
  const freshness = (d: Date | null | undefined) => {
    if (!d) return "none";
    const days = (now - d.getTime()) / 86_400_000;
    return days <= 2 ? "fresh" : days <= 5 ? "cooling" : "cold";
  };

  const cards = leads.map((l) => {
    const last = lastAt.get(l.clientId) ?? null;
    return {
      id: l.id,
      stageId: l.stageId,
      client: { id: l.client.id, name: l.client.name, phone: l.client.phone, tags: l.client.tags },
      listing: l.listing,
      project: l.project,
      valueIqd: l.valueIqd != null ? Number(l.valueIqd) : null,
      valueIsMonthly: track === "RENT",
      expectedClose: l.expectedClose?.toISOString().slice(0, 10) ?? null,
      stars: l.stars,
      agent: l.agent,
      stageEnteredAtMillis: l.stageEnteredAt.getTime(),
      daysInStage: Math.max(0, Math.floor((now - l.stageEnteredAt.getTime()) / 86_400_000)),
      lastActivityAtMillis: last?.getTime() ?? null,
      freshness: freshness(last),
      followUpLate: late.has(l.id),
      nextActionAtMillis: l.nextActionAt?.getTime() ?? null,
      slaDueAtMillis: l.respondedAt ? null : (l.slaDueAt?.getTime() ?? null),
      lostReason: l.lostReason,
      pendingTransfer: l.transfers[0]
        ? { id: l.transfers[0].id, toName: l.transfers[0].toUser.name, canCancel: manager || l.transfers[0].requestedById === user.id }
        : null,
    };
  });
  return ok({
    track,
    closedDays: CLOSED_DAYS,
    stages: stages.map((s) => ({
      id: s.id, name: s.name, color: colorHex(s.color), colorKey: s.color, sort: s.sort, isDefault: s.isDefault, isWon: s.isWon, isLost: s.isLost,
      leads: cards.filter((c) => c.stageId === s.id),
    })),
  });
});
