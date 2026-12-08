import Link from "next/link";
import { BadgeDollarSign, ChartPie, HandCoins, Landmark, Receipt } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, FINANCE } from "@/lib/session";
import { fmtCompact, fmtNum } from "@/lib/money";
import { moneyStatusLabel, roleLabel } from "@/lib/labels";
import { loadProjectReport, parseRange, rangeLabel } from "@/lib/reports";
import { Avatar, Badge, Card, EmptyState, LinkButton, Num, PageHeader, Select, Stat, Table, Td, Th, cx } from "@/components/ui";
import { ExportLinks, RangeForm, qs } from "../_ui";

export default async function ProjectReportPage({ searchParams }: PageProps<"/app/reports/projects">) {
  const user = await requireAgency(FINANCE);
  const a = user.agencyId;
  const sp = await searchParams;
  const range = parseRange(sp);
  const developerId = typeof sp.developerId === "string" ? sp.developerId : undefined;
  const projectId = typeof sp.projectId === "string" ? sp.projectId : undefined;
  const includeAgents = sp.includeAgents === "1";

  const [developers, projects] = await Promise.all([
    prisma.developer.findMany({ where: { agencyId: a }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.project.findMany({ where: { agencyId: a, ...(developerId ? { developerId } : {}) }, orderBy: { nameAr: "asc" }, select: { id: true, nameAr: true } }),
  ]);
  // A project picked under another developer is dropped when the developer changes.
  const pid = projectId && projects.some((p) => p.id === projectId) ? projectId : undefined;
  const r = await loadProjectReport(a, range, { projectId: pid, developerId, includeAgents });
  const base = { ...range, developerId, projectId: pid, includeAgents: includeAgents ? "1" : undefined };

  return (
    <>
      <PageHeader
        title="تقرير المشاريع"
        description={r ? <>{r.scope.kind === "project" ? `مشروع ${r.scope.name} · ${r.scope.developerName}` : `المطوّر ${r.scope.name}`} · {rangeLabel(range)}</> : "اختر مطوّراً أو مشروعاً لعرض مبيعاته المؤكدة."}
        actions={r && <ExportLinks href={`/app/reports/projects/export?${qs(base)}`} formats={["xlsx", "pdf"]} />}
      />
      <RangeForm action="/app/reports/projects" range={range}>
        <label className="block w-52">
          <span className="mb-1.5 block text-caption font-medium text-ink">المطوّر</span>
          <Select name="developerId" defaultValue={developerId ?? ""} placeholder="كل المطوّرين" options={developers.map((d) => ({ value: d.id, label: d.name }))} />
        </label>
        <label className="block w-56">
          <span className="mb-1.5 block text-caption font-medium text-ink">المشروع</span>
          <Select name="projectId" defaultValue={pid ?? ""} placeholder={developerId ? "كل مشاريع المطوّر" : "اختر مشروعاً"} options={projects.map((p) => ({ value: p.id, label: p.nameAr }))} />
        </label>
        <label className="flex items-center gap-2 pb-2 text-caption text-ink">
          <input type="checkbox" name="includeAgents" value="1" defaultChecked={includeAgents} className="size-4 accent-petrol" /> عرض عمولات الأشخاص
        </label>
      </RangeForm>

      {!r ? (
        <Card>
          <EmptyState
            icon={ChartPie}
            title="اختر مطوّراً أو مشروعاً"
            description={developers.length ? "استخدم القائمتين أعلاه ثم اضغط تطبيق." : "لا يوجد مطوّرون بعد. أضفهم من صفحة المطوّرين والمشاريع."}
            action={developers.length ? undefined : <LinkButton href="/app/projects" variant="secondary">المطوّرون والمشاريع</LinkButton>}
          />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="عدد المبيعات" icon={Receipt} value={<Num>{r.totals.salesCount}</Num>} />
            <Stat label="إجمالي البيع" icon={Landmark} value={fmtCompact(r.totals.totalPriceIqd)} />
            <Stat label="صافي العمولة" icon={HandCoins} value={fmtCompact(r.totals.netCommissionIqd)} hint={<Num>{`$${fmtNum(r.totals.netCommissionUsd)}`}</Num>} />
            <Stat label="حصة الشركة" icon={BadgeDollarSign} value={<span className={cx(r.totals.companyRemainingIqd < 0 && "text-flag")}>{fmtCompact(r.totals.companyRemainingIqd)}</span>} />
          </div>

          <section className="mt-6">
            {r.items.length === 0 ? (
              <Card><EmptyState icon={Receipt} title="لا مبيعات مؤكدة لهذا النطاق" description="جرّب فترة أخرى." /></Card>
            ) : (
              <Table className="[&_table]:min-w-[1000px]">
                <thead>
                  <tr>
                    <Th>المرجع</Th><Th>التاريخ</Th><Th>الزبون</Th><Th>المشروع</Th>
                    <Th className="text-end">سعر البيع</Th><Th className="text-end">صافي العمولة</Th><Th className="text-end">حصة الشركة</Th><Th>عمولة المطوّر</Th>
                  </tr>
                </thead>
                <tbody>
                  {r.items.map((s) => (
                    <tr key={s.id}>
                      <Td><Link href={`/app/sales/${s.id}`} className="text-petrol hover:underline"><Num>{s.refNo ?? "-"}</Num></Link></Td>
                      <Td><Num className="text-slate">{s.saleDate ?? "-"}</Num></Td>
                      <Td className="text-ink">{s.customerName}</Td>
                      <Td className="text-slate">{s.projectName ?? "-"}</Td>
                      <Td className="text-end"><Num>{fmtNum(s.totalPriceIqd)}</Num></Td>
                      <Td className="text-end"><Num className="font-medium text-ink">{fmtNum(s.netCommissionIqd)}</Num></Td>
                      <Td className="text-end"><Num className={s.companyRemainingIqd < 0 ? "text-flag" : undefined}>{fmtNum(s.companyRemainingIqd)}</Num></Td>
                      <Td><Badge tone={s.devCommissionStatus === "RECEIVED" ? "gain" : s.devCommissionStatus === "PARTIAL" ? "petrol" : "neutral"}>{moneyStatusLabel[s.devCommissionStatus]}</Badge></Td>
                    </tr>
                  ))}
                  <tr className="bg-paper font-semibold">
                    <Td>المجموع</Td><Td /><Td /><Td />
                    <Td className="text-end"><Num>{fmtNum(r.totals.totalPriceIqd)}</Num></Td>
                    <Td className="text-end"><Num>{fmtNum(r.totals.netCommissionIqd)}</Num></Td>
                    <Td className="text-end"><Num>{fmtNum(r.totals.companyRemainingIqd)}</Num></Td>
                    <Td />
                  </tr>
                </tbody>
              </Table>
            )}
          </section>

          {includeAgents && (
            <Card className="mt-6" title="عمولات الأشخاص في هذا النطاق" bodyClassName="p-0">
              {r.agents.length === 0 ? (
                <EmptyState title="لا عمولات لأشخاص مسجَّلين" />
              ) : (
                <table className="w-full text-body">
                  <thead>
                    <tr><Th>الشخص</Th><Th>الدور</Th><Th className="text-end">المبيعات</Th><Th className="text-end">الإجمالي</Th><Th className="text-end">مدفوع</Th><Th className="text-end">متبقٍ</Th></tr>
                  </thead>
                  <tbody>
                    {r.agents.map((p) => (
                      <tr key={p.userId}>
                        <Td><Link href={`/app/people/${p.userId}`} className="flex items-center gap-2.5 font-medium text-ink hover:text-petrol"><Avatar name={p.name} size="sm" /> {p.name}</Link></Td>
                        <Td className="text-slate">{roleLabel[p.role]}</Td>
                        <Td className="text-end"><Num>{p.salesCount}</Num></Td>
                        <Td className="text-end"><Num className="font-medium text-ink">{fmtNum(p.totalIqd)}</Num></Td>
                        <Td className="text-end"><Num className="text-slate">{fmtNum(p.paidIqd)}</Num></Td>
                        <Td className="text-end"><Num className={p.unpaidIqd > 0 ? "font-medium text-flag" : "text-slate"}>{fmtNum(p.unpaidIqd)}</Num></Td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
          )}
        </>
      )}
    </>
  );
}
