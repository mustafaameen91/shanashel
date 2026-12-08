import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireAgency, FINANCE } from "@/lib/session";
import { num, round2 } from "@/lib/money";
import { PageHeader } from "@/components/ui";
import { saveSaleAction } from "../../actions";
import { SaleForm } from "../../SaleForm";
import { loadFormOptions } from "../../form-data";

// A typed amount was stored as a recomputed %; restore it as an override when the % alone would not reproduce it.
const overrideOf = (s: { baseIqd: unknown; percentage: unknown; amountIqd: unknown }) =>
  round2((num(s.baseIqd) * num(s.percentage)) / 100) === num(s.amountIqd) ? null : num(s.amountIqd);

const pairOverride = (base: unknown, pct: unknown, amount: unknown) =>
  round2((num(base) * num(pct)) / 100) === num(amount) ? null : num(amount);

export default async function EditSalePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAgency(FINANCE);
  const { id } = await params;
  const sale = await prisma.sale.findFirst({
    where: { id, agencyId: user.agencyId },
    include: {
      customer: { select: { name: true } },
      splits: { orderBy: { position: "asc" }, include: { payments: { select: { amountIqd: true } } } },
      attachments: { select: { slot: true, originalName: true } },
    },
  });
  if (!sale) notFound();
  if (sale.lockedAt) redirect(`/app/sales/${id}`);
  const opts = await loadFormOptions(user.agencyId, sale.splits.map((s) => s.userId).filter((x): x is string => !!x));
  const isDraft = sale.status === "DRAFT";
  // A draft from the pipeline may carry no splits yet; start it with the lead's agent.
  const lead = isDraft && sale.splits.length === 0 && sale.leadId ? await prisma.lead.findFirst({ where: { id: sale.leadId, agencyId: user.agencyId }, select: { agentId: true } }) : null;

  return (
    <>
      <PageHeader
        title={isDraft ? `مراجعة مسودة بيع · ${sale.customer.name}` : <>تعديل البيع <bdi className="num">{sale.refNo}</bdi></>}
        description={isDraft ? "مسودة أنشأها خط المبيعات عند كسب الطلب. راجع الأرقام وحصص العمولة ثم أكّد البيع." : "أي تعديل يعيد حساب العمولة والحصص من جديد."}
        back={{ href: `/app/sales/${id}`, label: isDraft ? "المسودة" : `البيع ${sale.refNo}` }}
      />
      <SaleForm
        action={saveSaleAction.bind(null, sale.id)}
        isDraft={isDraft}
        attachments={sale.attachments}
        clients={opts.clients}
        projects={opts.projects}
        team={opts.team}
        initial={{
          customerId: sale.customerId,
          projectId: sale.projectId ?? "",
          unitId: sale.unitId ?? "",
          saleDate: (sale.saleDate ?? new Date()).toISOString().slice(0, 10),
          bookingPaymentDate: sale.bookingPaymentDate?.toISOString().slice(0, 10) ?? "",
          contractDate: sale.contractDate?.toISOString().slice(0, 10) ?? "",
          totalPriceIqd: num(sale.totalPriceIqd),
          fxRateIqdPerUsd: num(sale.fxRateIqdPerUsd) || opts.fxRate,
          commissionPct: num(sale.commissionPct),
          commissionIqdOverride: pairOverride(sale.totalPriceIqd, sale.commissionPct, sale.commissionIqd),
          adminFeePct: num(sale.adminFeePct),
          adminFeeIqdOverride: pairOverride(sale.commissionIqd, sale.adminFeePct, sale.adminFeeIqd),
          topupPct: num(sale.topupPct),
          topupIqdOverride: pairOverride(sale.totalPriceIqd, sale.topupPct, sale.topupIqd),
          topupAffectsPool: num(sale.topupIqd) > 0 ? sale.topupAffectsPool : true,
          topupName: sale.topupName ?? "",
          kickbackPct: num(sale.kickbackPct),
          kickbackIqdOverride: pairOverride(sale.commissionIqd, sale.kickbackPct, sale.kickbackIqd),
          kickbackName: sale.kickbackName ?? "",
          notes: sale.notes ?? "",
          splits: sale.splits.length
            ? sale.splits.map((s) => ({
                id: s.id, userId: s.userId, recipientName: s.recipientName, role: s.role, baseMode: s.baseMode, percentage: num(s.percentage),
                amountOverride: overrideOf(s), paidIqd: round2(s.payments.reduce((a, p) => a + num(p.amountIqd), 0)),
              }))
            : [{ id: null, userId: lead?.agentId ?? null, recipientName: null, role: "AGENT", baseMode: "TOTAL", percentage: 40, amountOverride: null, paidIqd: 0 }],
        }}
      />
    </>
  );
}
