import { BadgeDollarSign, CalendarRange, HandCoins, Landmark, Receipt } from "lucide-react";
import { requireAgency, FINANCE } from "@/lib/session";
import { fmtCompact, fmtNum, round2 } from "@/lib/money";
import { availableYears, loadConfirmedSales, monthName, monthlyByProject, monthlyCommissionRows, monthsOfYear } from "@/lib/reports";
import { Card, EmptyState, Num, PageHeader, Stat, Table, Td, Th, cx } from "@/components/ui";
import { ColumnChart } from "@/components/charts/ColumnChart";
import { StackedColumnChart } from "../_charts";
import { Chips, ExportLinks } from "../_ui";

export default async function MonthlyReportPage({ searchParams }: PageProps<"/app/reports/monthly">) {
  const user = await requireAgency(FINANCE);
  const a = user.agencyId;
  const sp = await searchParams;
  const years = await availableYears(a);
  const year = years.includes(Number(sp.year)) ? Number(sp.year) : years[0];
  const sales = await loadConfirmedSales(a, { saleDate: { gte: new Date(Date.UTC(year, 0, 1)), lt: new Date(Date.UTC(year + 1, 0, 1)) } });
  const months = monthlyCommissionRows(sales, monthsOfYear(year));
  const byProject = monthlyByProject(sales);
  const t = months.reduce(
    (acc, m) => {
      for (const k of Object.keys(acc) as (keyof typeof acc)[]) acc[k] = round2(acc[k] + m[k]);
      return acc;
    },
    { salesCount: 0, totalPriceIqd: 0, netCommissionIqd: 0, agentsIqd: 0, managerIqd: 0, teamLeaderIqd: 0, othersIqd: 0, companyRemainingIqd: 0 },
  );
  const chart = months.map((m) => ({ ...m, label: monthName(m.ym), hint: monthName(m.ym, true) }));

  return (
    <>
      <PageHeader
        title="التقرير الشهري"
        description={<>توزيع العمولة والمبيعات المؤكدة شهراً بشهر لسنة <Num>{year}</Num>.</>}
        actions={
          <>
            <Chips active={String(year)} items={years.map((y) => ({ key: String(y), label: String(y), href: `/app/reports/monthly?year=${y}` }))} />
            <ExportLinks href={`/app/reports/monthly/export?year=${year}`} formats={["xlsx"]} />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="عدد المبيعات" icon={Receipt} value={<Num>{t.salesCount}</Num>} />
        <Stat label="إجمالي البيع" icon={Landmark} value={fmtCompact(t.totalPriceIqd)} />
        <Stat label="صافي العمولة" icon={HandCoins} value={fmtCompact(t.netCommissionIqd)} />
        <Stat label="حصة الشركة" icon={BadgeDollarSign} value={<span className={cx(t.companyRemainingIqd < 0 && "text-flag")}>{fmtCompact(t.companyRemainingIqd)}</span>} />
      </div>

      {sales.length === 0 ? (
        <Card className="mt-6">
          <EmptyState icon={CalendarRange} title={`لا مبيعات مؤكدة في ${year}`} description="اختر سنة أخرى أو أكّد المبيعات المسودّة." />
        </Card>
      ) : (
        <>
          <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
            <Card title="توزيع صافي العمولة" actions={<span className="text-caption text-slate">د.ع · شهرياً</span>}>
              <StackedColumnChart data={chart} label="توزيع صافي العمولة شهرياً" />
            </Card>
            <Card title="عدد المبيعات" actions={<span className="text-caption text-slate">المجموع <Num className="font-medium text-ink">{t.salesCount}</Num></span>}>
              <ColumnChart data={chart.map((m) => ({ label: m.label, hint: m.hint, value: m.salesCount }))} kind="count" seriesLabel="بيع" height={260} />
            </Card>
          </div>

          <h2 className="mb-3 mt-8 text-body font-semibold text-ink">حسب الشهر</h2>
          <Table className="[&_table]:min-w-[1100px]">
            <thead>
              <tr>
                <Th>الشهر</Th><Th className="text-end">المبيعات</Th><Th className="text-end">إجمالي البيع</Th><Th className="text-end">صافي العمولة</Th>
                <Th className="text-end">الوكلاء</Th><Th className="text-end">المدير</Th><Th className="text-end">قائد الفريق</Th><Th className="text-end">آخرون</Th><Th className="text-end">الشركة</Th>
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.ym} className={cx(!m.salesCount && "text-slate")}>
                  <Td>{monthName(m.ym, true)}</Td>
                  <Td className="text-end"><Num>{m.salesCount}</Num></Td>
                  <Td className="text-end"><Num>{fmtNum(m.totalPriceIqd)}</Num></Td>
                  <Td className="text-end"><Num className="font-medium">{fmtNum(m.netCommissionIqd)}</Num></Td>
                  <Td className="text-end"><Num>{fmtNum(m.agentsIqd)}</Num></Td>
                  <Td className="text-end"><Num>{fmtNum(m.managerIqd)}</Num></Td>
                  <Td className="text-end"><Num>{fmtNum(m.teamLeaderIqd)}</Num></Td>
                  <Td className="text-end"><Num>{fmtNum(m.othersIqd)}</Num></Td>
                  <Td className="text-end"><Num className={m.companyRemainingIqd < 0 ? "text-flag" : "font-medium"}>{fmtNum(m.companyRemainingIqd)}</Num></Td>
                </tr>
              ))}
              <tr className="bg-paper font-semibold">
                <Td>المجموع</Td>
                <Td className="text-end"><Num>{t.salesCount}</Num></Td>
                <Td className="text-end"><Num>{fmtNum(t.totalPriceIqd)}</Num></Td>
                <Td className="text-end"><Num>{fmtNum(t.netCommissionIqd)}</Num></Td>
                <Td className="text-end"><Num>{fmtNum(t.agentsIqd)}</Num></Td>
                <Td className="text-end"><Num>{fmtNum(t.managerIqd)}</Num></Td>
                <Td className="text-end"><Num>{fmtNum(t.teamLeaderIqd)}</Num></Td>
                <Td className="text-end"><Num>{fmtNum(t.othersIqd)}</Num></Td>
                <Td className="text-end"><Num>{fmtNum(t.companyRemainingIqd)}</Num></Td>
              </tr>
            </tbody>
          </Table>

          <h2 className="mb-3 mt-8 text-body font-semibold text-ink">حسب المشروع لكل شهر</h2>
          <Table>
            <thead>
              <tr><Th>الشهر</Th><Th>المشروع</Th><Th className="text-end">المبيعات</Th><Th className="text-end">إجمالي البيع</Th><Th className="text-end">صافي العمولة</Th><Th className="text-end">حصة الشركة</Th></tr>
            </thead>
            <tbody>
              {byProject.map((r) => (
                <tr key={`${r.ym}|${r.projectName}`}>
                  <Td className="text-slate">{monthName(r.ym, true)}</Td>
                  <Td className="text-ink">{r.projectName}</Td>
                  <Td className="text-end"><Num>{r.salesCount}</Num></Td>
                  <Td className="text-end"><Num>{fmtNum(r.totalPriceIqd)}</Num></Td>
                  <Td className="text-end"><Num className="font-medium text-ink">{fmtNum(r.netCommissionIqd)}</Num></Td>
                  <Td className="text-end"><Num className={r.companyRemainingIqd < 0 ? "text-flag" : undefined}>{fmtNum(r.companyRemainingIqd)}</Num></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </>
      )}
    </>
  );
}
