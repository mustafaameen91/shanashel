// Lead assignment core: fair round-robin, reassignment, SLA deadline, "contacted", follow-up sync.
// Used by server actions AND by background jobs, so it must not import "server-only" modules:
// prisma + notify only, and every function takes agencyId explicitly.
import type { ReassignReason, Role, Track } from "@prisma/client";
import { prisma } from "./db";
import { clearEntityNotifications, notify, notifyRoles } from "./notify";

/** Two bounces (SLA or manual) and managers are told the lead needs a look. */
export const BOUNCE_ALERT = 2;
const MANAGER_ROLES: Role[] = ["AGENCY_OWNER", "MANAGER"];
/** Activities that count as a real contact with the client (stop the SLA timer). */
export const CONTACT_TYPES = ["CALL", "WHATSAPP", "VIEWING", "MEETING"] as const;

/** Round-robin pool per track: sales agents work SALE, rental agents work RENT. */
export const eligibleRoles = (track: Track): Role[] => (track === "SALE" ? ["AGENT"] : ["RENTAL_AGENT"]);

/** Anyone a manager may name for a track: CRM roles whose track access includes it. */
export const canWorkTrack = (role: Role, track: Track) =>
  role === "AGENCY_OWNER" || role === "MANAGER" || (track === "SALE" ? role === "AGENT" : role === "RENTAL_AGENT");

/** People who can actually work a lead: active and able to sign in. */
export const CAN_WORK = { isActive: true, canLogin: true } as const;

/** Effective SLA in minutes: per-lead override (0 = none), else the agency default. */
export const effectiveSla = (slaMinutes: number | null | undefined, agencyDefault: number) => slaMinutes ?? agencyDefault;
export const slaDeadline = (minutes: number, from = new Date()) => (minutes > 0 ? new Date(from.getTime() + minutes * 60_000) : null);

/**
 * Fair round-robin: among active, login-capable agents of the track, the one with the
 * fewest open leads; tie-break = assigned longest ago. Excludes the current owner on reassign.
 */
export async function pickNextAgent(agencyId: string, track: Track, excludeUserId?: string | null): Promise<string | null> {
  const candidates = await prisma.user.findMany({
    where: { agencyId, ...CAN_WORK, role: { in: eligibleRoles(track) }, ...(excludeUserId ? { id: { not: excludeUserId } } : {}) },
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });
  if (!candidates.length) return null;
  const rows = await prisma.lead.groupBy({
    by: ["agentId"],
    where: { agencyId, closedAt: null, agentId: { in: candidates.map((c) => c.id) } },
    _count: { _all: true },
    _max: { assignedAt: true },
  });
  const load = new Map(candidates.map((c) => [c.id, { count: 0, last: 0 }]));
  for (const r of rows) if (r.agentId) load.set(r.agentId, { count: r._count._all, last: r._max.assignedAt?.getTime() ?? 0 });
  return [...load.entries()].sort((a, b) => a[1].count - b[1].count || a[1].last - b[1].last)[0][0];
}

/**
 * Hand a lead to the next agent in turn (or a named one): log the handoff, restart the SLA
 * clock, notify the new owner, and alert managers once it has bounced twice.
 * Returns null when nobody is eligible.
 */
export async function reassignLead(
  agencyId: string,
  leadId: string,
  reason: ReassignReason,
  opts: { toUserId?: string; byUserId?: string } = {},
): Promise<{ toUserId: string; toName: string; managerAlert: boolean } | null> {
  const lead = await prisma.lead.findFirst({
    where: { id: leadId, agencyId },
    include: { client: { select: { name: true } }, agent: { select: { name: true } }, agency: { select: { defaultSlaMin: true } } },
  });
  if (!lead) return null;
  const toUserId = opts.toUserId ?? (await pickNextAgent(agencyId, lead.track, lead.agentId));
  if (!toUserId || toUserId === lead.agentId) return null;
  const to = await prisma.user.findFirst({ where: { id: toUserId, agencyId, ...CAN_WORK }, select: { name: true } });
  if (!to) return null;

  const now = new Date();
  const count = lead.reassignmentCount + 1;
  const why = reason === "SLA_TIMEOUT" ? "انتهاء مهلة الرد" : reason === "ROUND_ROBIN" ? "التوزيع التلقائي" : "إسناد يدوي";
  await prisma.$transaction([
    prisma.lead.updateMany({
      where: { id: lead.id, agencyId },
      data: {
        agentId: toUserId,
        assignedAt: now,
        reassignmentCount: count,
        // The new owner gets a fresh response window (unless the lead was already answered).
        slaDueAt: lead.respondedAt ? lead.slaDueAt : slaDeadline(effectiveSla(lead.slaMinutes, lead.agency.defaultSlaMin), now),
      },
    }),
    prisma.leadReassignment.create({ data: { agencyId, leadId: lead.id, fromUserId: lead.agentId, toUserId, reason } }),
    prisma.activity.create({
      data: {
        agencyId, leadId: lead.id, clientId: lead.clientId, authorId: opts.byUserId ?? null, type: "ASSIGNMENT",
        body: `أُعيد إسناد الطلب من ${lead.agent?.name ?? "غير مُسند"} إلى ${to.name} (${why}).`,
      },
    }),
  ]);

  if (lead.agentId) await clearEntityNotifications("lead", lead.id, lead.agentId);
  const link = `/app/leads/${lead.id}`;
  await notify(agencyId, [toUserId === opts.byUserId ? null : toUserId], {
    type: "LEAD_REASSIGNED",
    title: `حُوّل إليك طلب: ${lead.client.name}`,
    body: reason === "SLA_TIMEOUT" ? "بسبب انتهاء مهلة الرد على الوكيل السابق" : "تحويل من المدير",
    link, entityType: "lead", entityId: lead.id,
  });
  const managerAlert = count >= BOUNCE_ALERT;
  if (managerAlert) {
    await notifyRoles(agencyId, MANAGER_ROLES, {
      type: "MANAGER_ALERT",
      title: `تحويل متكرر: ${lead.client.name}`,
      body: `حُوّل هذا الطلب ${count} مرات وقد يحتاج إلى مراجعة.`,
      link, entityType: "lead", entityId: lead.id,
    });
  }
  return { toUserId, toName: to.name, managerAlert };
}

/**
 * Records the first real contact: respondedAt + immutable responseTimeSeconds (the where
 * clause makes it write-once). Clears that agent's notifications for the lead.
 */
export async function markLeadResponded(agencyId: string, leadId: string, userId: string) {
  const lead = await prisma.lead.findFirst({ where: { id: leadId, agencyId }, select: { respondedAt: true, createdAt: true } });
  if (!lead || lead.respondedAt) return false;
  const now = new Date();
  const from = lead.createdAt; // the client's wait, from enquiry to first contact
  const { count } = await prisma.lead.updateMany({
    where: { id: leadId, agencyId, respondedAt: null },
    data: { respondedAt: now, responseTimeSeconds: Math.max(0, Math.round((now.getTime() - from.getTime()) / 1000)) },
  });
  await clearEntityNotifications("lead", leadId, userId);
  return count > 0;
}

/** Lead.nextActionAt mirrors the nearest open follow-up, so lists and boards can sort by it. */
export async function syncNextAction(agencyId: string, leadId: string | null | undefined) {
  if (!leadId) return;
  const next = await prisma.activity.findFirst({
    where: { agencyId, leadId, isDone: false, dueAt: { not: null } },
    orderBy: { dueAt: "asc" },
    select: { dueAt: true, body: true },
  });
  await prisma.lead.updateMany({
    where: { id: leadId, agencyId },
    data: { nextActionAt: next?.dueAt ?? null, nextActionNote: next ? next.body.slice(0, 190) : null },
  });
}
