import "server-only";
// CRM -> finance bridge: a won SALE-track lead becomes a DRAFT sale for the accountant to complete.
// RENT leads never draft a sale (finance is built around developer commission on sales).
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { notifyRoles } from "./notify";

async function latestRate(agencyId: string) {
  const r = await prisma.fxRate.findFirst({ where: { agencyId }, orderBy: { rateDate: "desc" }, select: { iqdPerUsd: true } });
  return r?.iqdPerUsd ?? 1310;
}

/**
 * Idempotent: Sale.leadId is unique, so a second call returns the existing sale.
 * New drafts: price = lead value, project commission %, one 0% AGENT split for the lead's agent
 * (the accountant sets the real split), and a DRAFT_SALE notification to owner/manager/accountant.
 */
export async function createDraftSaleFromLead(agencyId: string, leadId: string, actorId?: string) {
  const lead = await prisma.lead.findFirst({
    where: { id: leadId, agencyId },
    include: { project: true, sale: true, client: { select: { name: true } }, listing: { select: { titleAr: true } } },
  });
  if (!lead || lead.track !== "SALE") return null;
  if (lead.sale) return lead.sale;
  const today = new Date();
  const rate = await latestRate(agencyId);
  try {
    const sale = await prisma.$transaction(async (tx) => {
      const s = await tx.sale.create({
        data: {
          agencyId,
          leadId,
          status: "DRAFT",
          refNo: null,
          customerId: lead.clientId,
          projectId: lead.projectId,
          totalPriceIqd: String(lead.valueIqd ?? 0),
          fxRateIqdPerUsd: rate,
          commissionPct: lead.project?.defaultCommissionPct ?? 0,
          saleDate: new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())),
          notes: lead.listing ? `العقار: ${lead.listing.titleAr}` : null,
          createdById: actorId ?? null,
        },
      });
      if (lead.agentId) {
        await tx.commissionSplit.create({
          data: { agencyId, saleId: s.id, userId: lead.agentId, role: "AGENT", baseMode: "REMAINDER", position: 1, percentage: 0, baseIqd: 0, amountIqd: 0 },
        });
      }
      return s;
    });
    await notifyRoles(
      agencyId,
      ["AGENCY_OWNER", "MANAGER", "ACCOUNTANT"],
      {
        type: "DRAFT_SALE",
        title: `صفقة مكتملة بانتظار التسجيل: ${lead.client.name}`,
        body: "أُنشئت مسودة بيع. أكمل السعر والعمولة ثم أكّدها.",
        link: `/app/sales/${sale.id}`,
        entityType: "sale",
        entityId: sale.id,
      },
      actorId,
    );
    return sale;
  } catch (e) {
    // Two drops racing: the unique leadId already holds the sale.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return prisma.sale.findUnique({ where: { leadId } });
    }
    throw e;
  }
}

/** Removes the lead's sale only while it is still a DRAFT; confirmed sales are never touched. */
export async function removeDraftSaleForLead(agencyId: string, leadId: string) {
  const sale = await prisma.sale.findFirst({ where: { agencyId, leadId, status: "DRAFT" }, select: { id: true } });
  if (!sale) return false;
  await prisma.sale.delete({ where: { id: sale.id } });
  await prisma.notification.deleteMany({ where: { agencyId, entityType: "sale", entityId: sale.id } });
  return true;
}
