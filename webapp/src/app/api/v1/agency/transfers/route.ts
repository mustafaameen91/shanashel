import { prisma } from "@/lib/db";
import { allowedTracks, isManager } from "@/lib/session";
import { ok, staffRoute } from "@/lib/mobile-agency";

// GET /api/v1/agency/transfers[?tab=pending|history] — like /app/transfers: managers see every
// request on their tracks; others see the ones they requested, give or receive.
export const GET = staffRoute(async (req, user) => {
  const manager = isManager(user.role);
  const tab = new URL(req.url).searchParams.get("tab") === "history" ? "history" : "pending";
  const scope = {
    agencyId: user.agencyId,
    lead: { track: { in: allowedTracks(user.role) } },
    ...(manager ? {} : { OR: [{ requestedById: user.id }, { fromUserId: user.id }, { toUserId: user.id }] }),
  };
  const [rows, pendingCount] = await Promise.all([
    prisma.dealTransfer.findMany({
      where: { ...scope, status: tab === "pending" ? "PENDING" : { not: "PENDING" } },
      orderBy: tab === "pending" ? { createdAt: "asc" } : { decidedAt: "desc" },
      take: 200,
      include: {
        lead: { select: { id: true, track: true, valueIqd: true, client: { select: { name: true, phone: true } }, stage: { select: { name: true } }, project: { select: { nameAr: true } } } },
        fromUser: { select: { name: true } },
        toUser: { select: { name: true } },
      },
    }),
    prisma.dealTransfer.count({ where: { ...scope, status: "PENDING" } }),
  ]);
  const ids = [...new Set(rows.flatMap((r) => [r.requestedById, r.decidedById].filter((x): x is string => !!x)))];
  const people = await prisma.user.findMany({ where: { agencyId: user.agencyId, id: { in: ids } }, select: { id: true, name: true } });
  const nameOf = new Map(people.map((p) => [p.id, p.name]));
  return ok({
    tab,
    manager,
    pendingCount,
    items: rows.map((r) => ({
      id: r.id,
      status: r.status,
      leadId: r.lead.id,
      track: r.lead.track,
      client: r.lead.client,
      stage: r.lead.stage.name,
      project: r.lead.project?.nameAr ?? null,
      valueIqd: r.lead.valueIqd != null ? Number(r.lead.valueIqd) : null,
      from: r.fromUser.name,
      to: r.toUser.name,
      requestedBy: nameOf.get(r.requestedById) ?? "",
      mine: r.requestedById === user.id,
      canDecide: manager,
      canCancel: r.status === "PENDING" && (manager || r.requestedById === user.id),
      note: r.note,
      decisionNote: r.decisionNote,
      decidedBy: r.decidedById ? (nameOf.get(r.decidedById) ?? null) : null,
      createdAtMillis: r.createdAt.getTime(),
      decidedAtMillis: r.decidedAt?.getTime() ?? null,
    })),
  });
});
