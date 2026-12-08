import { requireAgency, FINANCE } from "@/lib/session";
import { PageHeader } from "@/components/ui";
import { saveSaleAction } from "../actions";
import { SaleForm } from "../SaleForm";
import { loadFormOptions } from "../form-data";

export default async function NewSalePage({ searchParams }: { searchParams: Promise<{ clientId?: string }> }) {
  const user = await requireAgency(FINANCE);
  const sp = await searchParams;
  const opts = await loadFormOptions(user.agencyId);
  return (
    <>
      <PageHeader
        title="بيع جديد"
        description="أدخل بيانات الصفقة وحصص العمولة. التوزيع يُحسب مباشرة ويُعاد حسابه عند الحفظ."
        back={{ href: "/app/sales", label: "المبيعات والعمولات" }}
      />
      <SaleForm
        action={saveSaleAction.bind(null, null)}
        isDraft={false}
        clients={opts.clients}
        projects={opts.projects}
        team={opts.team}
        initial={{
          customerId: opts.clients.some((c) => c.id === sp.clientId) ? sp.clientId! : "",
          projectId: "",
          unitId: "",
          saleDate: new Date().toISOString().slice(0, 10),
          bookingPaymentDate: "",
          contractDate: "",
          totalPriceIqd: 0,
          fxRateIqdPerUsd: opts.fxRate,
          commissionPct: 2,
          adminFeePct: 5,
          commissionIqdOverride: null,
          adminFeeIqdOverride: null,
          topupPct: 0,
          topupIqdOverride: null,
          topupAffectsPool: true,
          topupName: "",
          kickbackPct: 0,
          kickbackIqdOverride: null,
          kickbackName: "",
          notes: "",
          splits: [{ id: null, userId: null, recipientName: null, role: "AGENT", baseMode: "TOTAL", percentage: 40, amountOverride: null, paidIqd: 0 }],
        }}
      />
    </>
  );
}
