import { z } from "zod";
import { fail } from "@/lib/mobile";
import { moveLeadToStage } from "@/lib/pipeline";
import { findLead, ok, parseBody, staffRoute, toLead } from "@/lib/mobile-agency";

const schema = z.object({ stageId: z.string().min(1), lostReason: z.string().trim().max(190).optional() });

// POST /api/v1/agency/leads/:id/move {stageId, lostReason?} — the one stage-change path
// (moveLeadToStage): aging reset, STAGE_CHANGE log, closedAt, draft sale on SALE won.
export const POST = staffRoute<{ id: string }>(async (req, user, { id }) => {
  const lead = await findLead(user, id);
  if (!lead) return fail(404, "lead_not_found");
  const b = await parseBody(req, schema);
  const r = await moveLeadToStage(user, lead.id, b.stageId, { lostReason: b.lostReason });
  if (!r.ok) return fail(400, r.error.includes("سبب") ? "lost_reason_required" : "invalid_stage", r.error);
  const fresh = await findLead(user, lead.id);
  return ok({ lead: toLead(fresh ?? lead), stageName: r.stageName ?? null, draftSaleId: r.draftSaleId ?? null, draftRemoved: r.draftRemoved ?? false });
});
