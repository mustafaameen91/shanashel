import { z } from "zod";
import type { ViewingStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { CAN_WORK } from "@/lib/leads";
import { CRM, isManager } from "@/lib/session";
import { fmtDateTime } from "@/lib/format";
import { ok, parseBody, staffRoute, toViewing, viewingInclude, viewingScope } from "@/lib/mobile-agency";

// Same transition table as app/app/viewings/actions.ts.
const allowed: Record<ViewingStatus, ViewingStatus[]> = {
  REQUESTED: ["CONFIRMED", "CANCELLED", "RESCHEDULED", "REJECTED"],
  CONFIRMED: ["COMPLETED", "NO_SHOW", "CANCELLED", "RESCHEDULED"],
  COMPLETED: [], NO_SHOW: [], CANCELLED: [], RESCHEDULED: ["CONFIRMED", "CANCELLED", "RESCHEDULED", "REJECTED"], REJECTED: [],
};

const schema = z.object({
  status: z.enum(["requested", "confirmed", "rescheduled", "completed", "no_show", "cancelled", "rejected"]).optional(),
  requestedAt: z.string().datetime().optional(),
  agencyNote: z.string().trim().max(500).nullable().optional(),
  outcome: z.string().trim().max(1000).nullable().optional(),
  assignedAgentId: z.string().nullable().optional(),
});

/** The client's open lead, preferring one on this listing, so the activity shows on the lead timeline too. */
async function openLeadId(agencyId: string, clientId: string, listingId: string) {
  const leads = await prisma.lead.findMany({ where: { agencyId, clientId, closedAt: null }, select: { id: true, listingId: true }, orderBy: { createdAt: "desc" } });
  return (leads.find((l) => l.listingId === listingId) ?? leads[0])?.id ?? null;
}

// PATCH /api/v1/agency/viewings/:id — confirm / reschedule (new time + note) / reject (reason) /
// complete (outcome) / no-show / cancel / assign (managers). Logs a VIEWING activity like the web.
export const PATCH = staffRoute<{ id: string }>(async (req, user, { id }) => {
  const v = await prisma.viewing.findFirst({ where: { id, ...viewingScope(user) }, include: viewingInclude });
  if (!v) return fail(404, "viewing_not_found");
  const b = await parseBody(req, schema);
  const a = user.agencyId;
  const to = b.status ? (b.status.toUpperCase() as ViewingStatus) : undefined;
  let log: string | null = null;
  let scheduledAt: Date | undefined;

  if (to && to !== v.status) {
    if (!allowed[v.status].includes(to)) return fail(409, "invalid_transition", "لا يمكن نقل المعاينة إلى هذه الحالة");
    if (to === "COMPLETED") {
      if (!b.outcome || b.outcome.length < 3) return fail(400, "outcome_required", "اكتب نتيجة المعاينة باختصار");
      log = `تمّت معاينة «${v.listing.titleAr}»: ${b.outcome}`;
    }
    if (to === "REJECTED") {
      if (!b.agencyNote || b.agencyNote.length < 3) return fail(400, "note_required", "اكتب سبب الرفض ليظهر للعميل");
      log = `رُفض طلب معاينة «${v.listing.titleAr}»: ${b.agencyNote}`;
    }
    if (to === "RESCHEDULED") {
      if (!b.requestedAt) return fail(400, "time_required", "اختر الموعد الجديد");
      scheduledAt = new Date(b.requestedAt);
      if (scheduledAt.getTime() < Date.now()) return fail(400, "time_in_past", "اختر موعداً قادماً");
      if (!b.agencyNote || b.agencyNote.length < 3) return fail(400, "note_required", "اكتب ملاحظة للعميل توضّح سبب تغيير الموعد");
      log = `تغيّر موعد معاينة «${v.listing.titleAr}» إلى ${fmtDateTime(scheduledAt)}: ${b.agencyNote}`;
    }
    if (to === "NO_SHOW") log = `لم يحضر العميل معاينة «${v.listing.titleAr}»`;
  }

  let agentId: string | null | undefined;
  if (b.assignedAgentId !== undefined && b.assignedAgentId !== v.agentId) {
    if (!isManager(user.role)) return fail(403, "managers_only");
    if (b.assignedAgentId) {
      const ag = await prisma.user.findFirst({ where: { id: b.assignedAgentId, agencyId: a, ...CAN_WORK, role: { in: CRM } }, select: { id: true } });
      if (!ag) return fail(400, "invalid_agent");
    }
    agentId = b.assignedAgentId;
  }

  await prisma.viewing.update({
    where: { id: v.id },
    data: {
      status: to,
      scheduledAt,
      agentId,
      agencyNote: b.agencyNote === undefined ? undefined : b.agencyNote,
      outcome: b.outcome === undefined ? undefined : b.outcome,
    },
  });
  if (log) {
    await prisma.activity.create({
      data: { agencyId: a, clientId: v.clientId, leadId: await openLeadId(a, v.clientId, v.listingId), authorId: user.id, type: "VIEWING", body: log },
    });
  }
  const fresh = await prisma.viewing.findFirst({ where: { id: v.id, agencyId: a }, include: viewingInclude });
  return ok(toViewing(fresh!));
});
