// Follow-up reminders (every minute): a heads-up ~1h before dueAt and one at the due time.
// Each fires once, guarded by remindedAhead / reminded. Job file: prisma + notify only.
import { prisma } from "../db";
import { notify } from "../notify";

const TYPE_LABEL: Record<string, string> = { NOTE: "ملاحظة", CALL: "اتصال", WHATSAPP: "واتساب", VIEWING: "معاينة", MEETING: "اجتماع", OTHER: "متابعة" };
const AHEAD_MIN = 60;

const select = {
  id: true, agencyId: true, type: true, authorId: true, leadId: true, clientId: true,
  client: { select: { name: true } },
  lead: { select: { agentId: true, client: { select: { name: true } } } },
} as const;
type Row = { id: string; agencyId: string; type: string; authorId: string | null; leadId: string | null; clientId: string | null; client: { name: string } | null; lead: { agentId: string | null; client: { name: string } } | null };

const label = (a: Row) => {
  const who = a.client?.name ?? a.lead?.client.name;
  return `${TYPE_LABEL[a.type] ?? "متابعة"}${who ? `: ${who}` : ""}`;
};
const link = (a: Row) => (a.leadId ? `/app/leads/${a.leadId}` : a.clientId ? `/app/clients/${a.clientId}` : "/app/followups");
// The person who scheduled it; if they are gone, whoever owns the lead now.
const recipient = (a: Row) => a.authorId ?? a.lead?.agentId ?? null;

export async function runReminders(): Promise<number> {
  const now = new Date();
  const soon = new Date(now.getTime() + AHEAD_MIN * 60_000);
  let sent = 0;

  const ahead = await prisma.activity.findMany({ where: { dueAt: { gt: now, lte: soon }, isDone: false, remindedAhead: false }, select, take: 500 });
  for (const a of ahead) {
    await notify(a.agencyId, [recipient(a)], { type: "ACTIVITY_DUE", title: `قريباً: ${label(a)}`, body: "موعد المتابعة خلال أقل من ساعة", link: link(a), entityType: "activity", entityId: a.id });
    await prisma.activity.update({ where: { id: a.id }, data: { remindedAhead: true } });
    sent++;
  }

  const due = await prisma.activity.findMany({ where: { dueAt: { lte: now }, isDone: false, reminded: false }, select, take: 500 });
  for (const a of due) {
    await notify(a.agencyId, [recipient(a)], { type: "ACTIVITY_DUE", title: `حان الموعد: ${label(a)}`, body: "المتابعة المجدولة مستحقة الآن", link: link(a), entityType: "activity", entityId: a.id });
    await prisma.activity.update({ where: { id: a.id }, data: { reminded: true, remindedAhead: true } });
    sent++;
  }
  return sent;
}
