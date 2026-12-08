import Link from "next/link";
import { BadgeDollarSign, FileSpreadsheet, HandCoins, Landmark, Receipt, Users, Wallet } from "lucide-react";
import { requireAgency, FINANCE } from "@/lib/session";
import { fmtCompact, fmtNum } from "@/lib/money";
import { employmentLabel, moneyStatusLabel, roleLabel } from "@/lib/labels";
import { CATEGORIES, loadGeneral, parseCategory, parseRange, rangeLabel, type Category } from "@/lib/reports";
import { Avatar, Badge, Card, EmptyState, LinkButton, Num, PageHeader, Stat, Table, Td, Th, btn, cx } from "@/components/ui";
import { Chips, ExportLinks, RangeForm, qs } from "../_ui";

const PAGE = 25;

export default async function GeneralReportPage({ searchParams }: PageProps<"/app/reports/general">) {
  const user = await requireAgency(FINANCE);
  const sp = await searchParams;
  const range = parseRange(sp);
  const category: Category = parseCategory(sp.category);
  const page = Math.max(1, Number(sp.page) || 1);
  const r = await loadGeneral(user.agencyId, range, category);
  const base = { ...range, category };
  const list = category === "sales" ? r.items : r.people;
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const slice = <T,>(xs: T[]) => xs.slice((page - 1) * PAGE, page * PAGE);

  return (
    <>
      <PageHeader
        title="التقرير العام"
        description={<>المبيعات المؤكدة وعمولات الأشخاص · {rangeLabel(range)}</>}
        actions={<ExportLinks href={`/app/reports/general/export?${qs(base)}`} formats={["xlsx", "pdf"]} />}
      />
      <RangeForm action="/app/reports/general" range={range} keep={{ category }}>
        <div>
          <span className="mb-1.5 block text-caption font-medium text-ink">التقرير</span>
          <Chips active={category} items={(Object.keys(CATEGORIES) as Category[]).map((k) => ({ key: k, label: CATEGORIES[k], href: `/app/reports/general?${qs({ ...range, category: k })}` }))} />
        </div>
      </RangeForm>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="عدد المبيعات" icon={Receipt} value={<Num>{r.totals.salesCount}</Num>} />
        <Stat label="إجمالي البيع" icon={Landmark} value={fmtCompact(r.totals.totalPriceIqd)} />
        {category === "sales" ? (
          <>
            <Stat label="صافي العمولة" icon={HandCoins} value={fmtCompact(r.totals.netCommissionIqd)} hint={<Num>{`$${fmtNum(r.totals.netCommissionUsd)}`}</Num>} />
            <Stat label="حصة الشركة" icon={BadgeDollarSign} value={<span className={cx(r.totals.companyRemainingIqd < 0 && "text-flag")}>{fmtCompact(r.totals.companyRemainingIqd)}</span>} />
          </>
        ) : (
          <>
            <Stat label="عمولات الأشخاص" icon={Wallet} value={fmtCompact(r.peopleTotals.totalIqd)} hint={<><Num>{r.peopleTotals.peopleCount}</Num> شخص</>} />
            <Stat label="المتبقي غير المدفوع" icon={HandCoins} value={<span className={cx(r.peopleTotals.unpaidIqd > 0 && "text-flag")}>{fmtCompact(r.peopleTotals.unpaidIqd)}</span>} hint={<>مدفوع <Num>{fmtCompact(r.peopleTotals.paidIqd)}</Num></>} />
          </>
        )}
      </div>

      <section className="mt-6">
        {list.length === 0 ? (
          <Card>
            <EmptyState
              icon={FileSpreadsheet}
              title={category === "sales" ? "لا مبيعات مؤكدة في هذه الفترة" : "لا عمولات لهذه الفئة في الفترة"}
              description="غيّر الفترة أو الفئة، أو أكّد المبيعات المسودّة من صفحة المبيعات."
              action={<LinkButton href="/app/sales" variant="secondary">فتح المبيعات</LinkButton>}
            />
          </Card>
        ) : category === "sales" ? (
          <Table className="[&_table]:min-w-[1000px]">
            <thead>
              <tr>
                <Th>المرجع</Th><Th>التاريخ</Th><Th>الزبون</Th><Th>المشروع</Th>
                <Th className="text-end">سعر البيع</Th><Th className="text-end">صافي العمولة</Th><Th className="text-end">حصة الشركة</Th><Th>عمولة المطوّر</Th>
              </tr>
            </thead>
            <tbody>
              {slice(r.items).map((s) => (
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
                <Td>المجموع</Td><Td /><Td><Num>{r.totals.salesCount}</Num> بيع</Td><Td />
                <Td className="text-end"><Num>{fmtNum(r.totals.totalPriceIqd)}</Num></Td>
                <Td className="text-end"><Num>{fmtNum(r.totals.netCommissionIqd)}</Num></Td>
                <Td className="text-end"><Num>{fmtNum(r.totals.companyRemainingIqd)}</Num></Td>
                <Td />
              </tr>
            </tbody>
          </Table>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>الشخص</Th><Th>الدور</Th><Th>التوظيف</Th>
                <Th className="text-end">المبيعات</Th><Th className="text-end">إجمالي العمولة</Th><Th className="text-end">مدفوع</Th><Th className="text-end">متبقٍ</Th>
              </tr>
            </thead>
            <tbody>
              {slice(r.people).map((p) => (
                <tr key={p.userId}>
                  <Td>
                    <Link href={`/app/people/${p.userId}`} className="flex items-center gap-2.5 font-medium text-ink hover:text-petrol">
                      <Avatar name={p.name} size="sm" /> {p.name}
                    </Link>
                  </Td>
                  <Td className="text-slate">{roleLabel[p.role]}</Td>
                  <Td className="text-slate">{employmentLabel[p.employmentType]}</Td>
                  <Td className="text-end"><Num>{p.salesCount}</Num></Td>
                  <Td className="text-end"><Num className="font-medium text-ink">{fmtNum(p.totalIqd)}</Num></Td>
                  <Td className="text-end"><Num className="text-slate">{fmtNum(p.paidIqd)}</Num></Td>
                  <Td className="text-end"><Num className={p.unpaidIqd > 0 ? "font-medium text-flag" : "text-slate"}>{fmtNum(p.unpaidIqd)}</Num></Td>
                </tr>
              ))}
              <tr className="bg-paper font-semibold">
                <Td>المجموع (<Num>{r.peopleTotals.peopleCount}</Num>)</Td><Td /><Td />
                <Td className="text-end"><Num>{r.peopleTotals.salesCount}</Num></Td>
                <Td className="text-end"><Num>{fmtNum(r.peopleTotals.totalIqd)}</Num></Td>
                <Td className="text-end"><Num>{fmtNum(r.peopleTotals.paidIqd)}</Num></Td>
                <Td className="text-end"><Num>{fmtNum(r.peopleTotals.unpaidIqd)}</Num></Td>
              </tr>
            </tbody>
          </Table>
        )}
        {pages > 1 && (
          <nav className="mt-3 flex items-center justify-between text-caption text-slate" aria-label="الصفحات">
            <span>صفحة <Num>{page}</Num> من <Num>{pages}</Num> · <Num>{list.length}</Num> سجل</span>
            <span className="flex gap-2">
              {page > 1 && <Link className={btn("secondary", "sm")} href={`/app/reports/general?${qs({ ...base, page: page - 1 })}`}>السابق</Link>}
              {page < pages && <Link className={btn("secondary", "sm")} href={`/app/reports/general?${qs({ ...base, page: page + 1 })}`}>التالي</Link>}
            </span>
          </nav>
        )}
        {category !== "sales" && <p className="mt-2 text-micro text-slate"><Users className="me-1 inline size-3" />الأشخاص المسجَّلون فقط. المستفيدون بالاسم دون سجل يظهرون في تقرير العمولات المستحقة.</p>}
      </section>
    </>
  );
}
