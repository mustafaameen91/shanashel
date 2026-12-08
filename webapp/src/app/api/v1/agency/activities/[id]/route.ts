import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { clearEntityNotifications } from "@/lib/notify";
import { syncNextAction } from "@/lib/leads";
import { isManager } from "@/lib/session";
import { activityInclude, ok, parseBody, staffRoute, toNote } from "@/lib/mobile-agency";

const schema = z.object({ isDone: z.boolean().optional(), dueAt: z.string().datetime().optional() });

// PATCH /api/v1/agency/activities/:id {isDone?} | {dueAt?} — mark a follow-up done/undo or
// reschedule it (reopens + re-arms reminders). Author or manager only (web rule).
export const PATCH = staffRoute<{ id: string }>(async (req, user, { id }) => {
  const act = await prisma.activity.findFirst({ where: { id, agencyId: user.agencyId } });
  if (!act || (act.authorId !== user.id && !isManager(user.role))) return fail(404, "activity_not_found");
  const b = await parseBody(req, schema);
  if (b.dueAt) {
    await prisma.activity.update({ where: { id: act.id }, data: { dueAt: new Date(b.dueAt), isDone: false, doneAt: null, reminded: false, remindedAhead: false } });
    await clearEntityNotifications("activity", act.id);
  } else if (b.isDone !== undefined) {
    if (!act.dueAt) return fail(409, "not_a_followup", "هذا النشاط ليس متابعة مجدولة");
    await prisma.activity.update({ where: { id: act.id }, data: { isDone: b.isDone, doneAt: b.isDone ? new Date() : null } });
    if (b.isDone) await clearEntityNotifications("activity", act.id);
  } else return fail(400, "invalid_body", "أرسل isDone أو dueAt");
  await syncNextAction(user.agencyId, act.leadId);
  const fresh = await prisma.activity.findUniqueOrThrow({ where: { id: act.id }, include: activityInclude });
  return ok(toNote(fresh));
});
