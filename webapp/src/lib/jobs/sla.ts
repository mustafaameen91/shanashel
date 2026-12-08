// SLA sweep (every minute, all agencies): an unanswered open lead past its response deadline
// goes to the next eligible agent. With nobody eligible, managers are alerted once.
// Job file: prisma + notify only (no "server-only" imports).
import { prisma } from "../db";
import { notifyRoles } from "../notify";
import { reassignLead } from "../leads";

export async function runSlaSweep(): Promise<{ scanned: number; reassigned: number; alerted: number }> {
  const leads = await prisma.lead.findMany({
    where: {
      respondedAt: null,
      closedAt: null,
      slaDueAt: { lt: new Date() },
      agentId: { not: null },
      OR: [{ slaMinutes: null }, { slaMinutes: { gt: 0 } }],
      agency: { status: { not: "SUSPENDED" } },
    },
    select: { id: true, agencyId: true, slaDueAt: true, client: { select: { name: true } } },
    orderBy: { slaDueAt: "asc" },
    take: 500,
  });

  let reassigned = 0;
  let alerted = 0;
  for (const lead of leads) {
    const r = await reassignLead(lead.agencyId, lead.id, "SLA_TIMEOUT");
    if (r) {
      reassigned++;
      continue;
    }
    // Nobody else can take it: tell managers once per missed deadline.
    const already = await prisma.notification.findFirst({
      where: { entityType: "lead", entityId: lead.id, type: "MANAGER_ALERT", createdAt: { gte: lead.slaDueAt! } },
      select: { id: true },
    });
    if (already) continue;
    await notifyRoles(lead.agencyId, ["AGENCY_OWNER", "MANAGER"], {
      type: "MANAGER_ALERT",
      title: `انتهت مهلة الرد: ${lead.client.name}`,
      body: "لا يوجد وكيل آخر متاح لتحويل الطلب إليه. تابعه بنفسك أو أسنده يدوياً.",
      link: `/app/leads/${lead.id}`,
      entityType: "lead",
      entityId: lead.id,
    });
    alerted++;
  }
  return { scanned: leads.length, reassigned, alerted };
}
