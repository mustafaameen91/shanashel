"use server";
// Activities (timeline entries + scheduled follow-ups) for leads and clients.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAgency, isAgent, isManager, CRM, type AgencyUser } from "@/lib/session";
import { clearEntityNotifications } from "@/lib/notify";
import { CONTACT_TYPES, markLeadResponded, syncNextAction } from "@/lib/leads";
import type { ActionResult } from "@/components/client";

const LOGGABLE = ["NOTE", "CALL", "WHATSAPP", "VIEWING", "MEETING", "OTHER"] as const;
const PROTECTED = ["SYSTEM", "STAGE_CHANGE", "ASSIGNMENT"];

const when = z.object({
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  dueTime: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal("")),
});
const dueOf = (d: z.infer<typeof when>) => (d.dueDate ? new Date(`${d.dueDate}T${d.dueTime || "10:00"}:00`) : null);

const addSchema = when.extend({
  type: z.enum(LOGGABLE),
  body: z.string().trim().min(2, "اكتب تفاصيل النشاط").max(5000, "النص طويل"),
  leadId: z.string().optional().or(z.literal("")),
  clientId: z.string().optional().or(z.literal("")),
});

function refresh(leadId?: string | null, clientId?: string | null) {
  if (leadId) revalidatePath(`/app/leads/${leadId}`);
  if (clientId) revalidatePath(`/app/clients/${clientId}`);
  revalidatePath("/app/leads");
  revalidatePath("/app/followups");
  revalidatePath("/app/activity");
  revalidatePath("/app/pipeline", "layout");
}

/** Agents only touch leads they own and clients they have a lead with. */
const leadWhere = (user: AgencyUser, id: string): Prisma.LeadWhereInput => ({ id, agencyId: user.agencyId, ...(isAgent(user.role) ? { agentId: user.id } : {}) });
const clientWhere = (user: AgencyUser, id: string): Prisma.ClientWhereInput => ({
  id, agencyId: user.agencyId, ...(isAgent(user.role) ? { leads: { some: { agentId: user.id } } } : {}),
});

/** Log an activity on a lead or a client, optionally scheduled (dueAt = follow-up). */
export async function addActivity(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(CRM);
  const parsed = addSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const dueAt = dueOf(d);

  let leadId: string | null = null;
  let clientId: string | null = null;
  if (d.leadId) {
    const lead = await prisma.lead.findFirst({ where: leadWhere(user, d.leadId), select: { id: true, clientId: true } });
    if (!lead) return { error: "الطلب غير موجود" };
    leadId = lead.id;
    clientId = lead.clientId;
  } else if (d.clientId) {
    const client = await prisma.client.findFirst({ where: clientWhere(user, d.clientId), select: { id: true } });
    if (!client) return { error: "العميل غير موجود" };
    clientId = client.id;
  } else return { error: "حدّد الطلب أو العميل" };

  await prisma.activity.create({ data: { agencyId: user.agencyId, leadId, clientId, authorId: user.id, type: d.type, body: d.body, dueAt } });
  if (leadId) {
    await prisma.lead.updateMany({ where: { id: leadId, agencyId: user.agencyId }, data: { lastActionAt: new Date() } });
    // A real contact (not a future plan) counts as the first response.
    if (!dueAt && (CONTACT_TYPES as readonly string[]).includes(d.type)) await markLeadResponded(user.agencyId, leadId, user.id);
    if (dueAt) await syncNextAction(user.agencyId, leadId);
  }
  refresh(leadId, clientId);
  return { ok: true, message: dueAt ? "جُدولت المتابعة" : "أُضيف النشاط" };
}

/** The activity if the caller may change it: its author, or a manager. */
async function editable(user: AgencyUser, id: string) {
  const act = await prisma.activity.findFirst({ where: { id, agencyId: user.agencyId } });
  if (!act) return null;
  if (act.authorId !== user.id && !isManager(user.role)) return null;
  return act;
}

/** Mark a follow-up done / undo. */
export async function toggleActivityDone(form: FormData): Promise<void> {
  const user = await requireAgency(CRM);
  const act = await editable(user, String(form.get("activityId") ?? ""));
  if (!act || !act.dueAt) return;
  const isDone = !act.isDone;
  await prisma.activity.updateMany({ where: { id: act.id, agencyId: user.agencyId }, data: { isDone, doneAt: isDone ? new Date() : null } });
  if (isDone) await clearEntityNotifications("activity", act.id);
  await syncNextAction(user.agencyId, act.leadId);
  refresh(act.leadId, act.clientId);
}

const rescheduleSchema = when.extend({ dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "اختر التاريخ") });

/** New due time: reopens the item and re-arms both reminders. */
export async function rescheduleActivity(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(CRM);
  const parsed = rescheduleSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const act = await editable(user, String(form.get("activityId") ?? ""));
  if (!act) return { error: "المتابعة غير موجودة أو لا تملك صلاحية تعديلها" };
  await prisma.activity.updateMany({
    where: { id: act.id, agencyId: user.agencyId },
    data: { dueAt: dueOf(parsed.data), isDone: false, doneAt: null, reminded: false, remindedAhead: false },
  });
  await clearEntityNotifications("activity", act.id);
  await syncNextAction(user.agencyId, act.leadId);
  refresh(act.leadId, act.clientId);
  return { ok: true, message: "تغيّر الموعد" };
}

/** Delete: own entries (managers any). System, stage and assignment entries stay for the audit trail. */
export async function deleteActivity(form: FormData): Promise<void> {
  const user = await requireAgency(CRM);
  const act = await editable(user, String(form.get("activityId") ?? ""));
  if (!act || PROTECTED.includes(act.type)) return;
  await prisma.activity.deleteMany({ where: { id: act.id, agencyId: user.agencyId } });
  await prisma.notification.deleteMany({ where: { agencyId: user.agencyId, entityType: "activity", entityId: act.id } });
  await syncNextAction(user.agencyId, act.leadId);
  refresh(act.leadId, act.clientId);
}
