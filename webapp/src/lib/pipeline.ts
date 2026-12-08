import "server-only";
// Pipeline core: per-track stages, the one stage-move path, and who may own a lead on a track.
import type { Prisma, Role, Track } from "@prisma/client";
import { prisma } from "./db";
import { allowedTracks, isAgent, type AgencyUser } from "./session";
import { createDraftSaleFromLead, removeDraftSaleForLead } from "./bridge";

export const TRACKS: Track[] = ["SALE", "RENT"];
export const trackSlug = (t: Track) => t.toLowerCase() as "sale" | "rent";
export const trackFromSlug = (s: string): Track | null => (s === "sale" ? "SALE" : s === "rent" ? "RENT" : null);

/** Roles that may own a lead on a track (Lintel roleEligible): managers work both, agents their own track. */
export const trackRoles = (t: Track): Role[] => (t === "SALE" ? ["AGENCY_OWNER", "MANAGER", "AGENT"] : ["AGENCY_OWNER", "MANAGER", "RENTAL_AGENT"]);
export const eligibleWhere = (agencyId: string, t: Track) => ({ agencyId, isActive: true, canLogin: true, role: { in: trackRoles(t) } });

/** Tenancy + track access + agent own-only, for every lead query or update. */
export const pipelineScope = (user: AgencyUser): Prisma.LeadWhereInput => ({
  agencyId: user.agencyId,
  track: { in: allowedTracks(user.role) },
  ...(isAgent(user.role) ? { agentId: user.id } : {}),
});

const DEFAULTS: Record<Track, { name: string; color: string; isDefault?: boolean; isWon?: boolean; isLost?: boolean }[]> = {
  SALE: [
    { name: "جديد", color: "slate", isDefault: true },
    { name: "تم التواصل", color: "petrol" },
    { name: "معاينة", color: "deep" },
    { name: "تفاوض", color: "ink" },
    { name: "تم البيع", color: "gain", isWon: true },
    { name: "خسارة", color: "flag", isLost: true },
  ],
  RENT: [
    { name: "جديد", color: "slate", isDefault: true },
    { name: "تم التواصل", color: "petrol" },
    { name: "معاينة", color: "deep" },
    { name: "تفاوض", color: "ink" },
    { name: "تم التأجير", color: "gain", isWon: true },
    { name: "خسارة", color: "flag", isLost: true },
  ],
};

/** Every agency gets a default stage set for each track that has none. Safe to call on every load. */
export async function ensureDefaultStages(agencyId: string) {
  const have = await prisma.leadStage.groupBy({ by: ["track"], where: { agencyId }, _count: true });
  if (TRACKS.every((t) => have.some((h) => h.track === t))) return;
  // Concurrent first loads (board + prefetch + settings) must not double-create: lock the agency row and re-check.
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM Agency WHERE id = ${agencyId} FOR UPDATE`;
    const now = await tx.leadStage.groupBy({ by: ["track"], where: { agencyId }, _count: true });
    const missing = TRACKS.filter((t) => !now.some((h) => h.track === t));
    if (!missing.length) return;
    await tx.leadStage.createMany({
      data: missing.flatMap((track) => DEFAULTS[track].map((s, sort) => ({ agencyId, track, sort, ...s }))),
    });
  });
}

export type MoveResult =
  | { ok: true; draftSaleId?: string | null; draftRemoved?: boolean; stageName?: string }
  | { ok: false; error: string };

/**
 * The one stage-change path (board drag, prev/next, menu, won/lost, lead page).
 * Resets aging (stageEnteredAt) and stale-alert eligibility, sets closedAt on won/lost,
 * logs STAGE_CHANGE, and runs the finance bridge on entering/leaving won.
 */
export async function moveLeadToStage(user: AgencyUser, leadId: string, stageId: string, opts: { lostReason?: string | null } = {}): Promise<MoveResult> {
  const lead = await prisma.lead.findFirst({ where: { id: leadId, ...pipelineScope(user) }, include: { stage: true } });
  if (!lead) return { ok: false, error: "الطلب غير موجود أو لا تملك صلاحية تعديله." };
  const stage = await prisma.leadStage.findFirst({ where: { id: stageId, agencyId: user.agencyId, track: lead.track } });
  if (!stage) return { ok: false, error: "المرحلة غير موجودة في هذا المسار." };
  if (stage.isLost && !opts.lostReason?.trim()) return { ok: false, error: "اكتب سبب الخسارة." };
  if (lead.stageId === stage.id) return { ok: true, stageName: stage.name };

  const closing = stage.isWon || stage.isLost;
  const reason = stage.isLost ? opts.lostReason!.trim() : null;
  const now = new Date();
  await prisma.$transaction([
    prisma.lead.updateMany({
      where: { id: lead.id, agencyId: user.agencyId },
      data: {
        stageId: stage.id,
        stageEnteredAt: now,
        staleNotifiedAt: null,
        closedAt: closing ? now : null,
        lostReason: reason,
      },
    }),
    prisma.activity.create({
      data: {
        agencyId: user.agencyId,
        leadId: lead.id,
        clientId: lead.clientId,
        authorId: user.id,
        type: "STAGE_CHANGE",
        body: `نُقل الطلب من «${lead.stage.name}» إلى «${stage.name}»${reason ? `. السبب: ${reason}` : ""}`,
      },
    }),
    prisma.notification.updateMany({ where: { entityType: "lead", entityId: lead.id, type: "DEAL_STALE", isRead: false }, data: { isRead: true } }),
  ]);

  let draftSaleId: string | null = null;
  let draftRemoved = false;
  if (stage.isWon) {
    const sale = await createDraftSaleFromLead(user.agencyId, lead.id, user.id);
    draftSaleId = sale?.status === "DRAFT" ? sale.id : null;
  }
  else if (lead.stage.isWon) draftRemoved = await removeDraftSaleForLead(user.agencyId, lead.id);
  return { ok: true, draftSaleId, draftRemoved, stageName: stage.name };
}
