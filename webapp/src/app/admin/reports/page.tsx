import Link from "next/link";
import { Building, CalendarCheck, Download, Eye, Inbox } from "lucide-react";
import { requireAdmin } from "@/lib/session";
import { fmtNum } from "@/lib/money";
import { Card, EmptyState, Field, Input, Num, PageHeader, Stat, Table, Td, Th, btn } from "@/components/ui";
import { parseRange, platformReport } from "./data";

export default async function AdminReports({ searchParams }: PageProps<"/admin/reports">) {
  await requireAdmin();
  const range = parseRange(await searchParams);
  const d = await platformReport(range);
  const qs = new URLSearchParams({ from: range.from, to: range.to }).toString();

  return (
    <>
      <PageHeader
        title="تقارير المنصة"
        description="أداء السوق عبر كل الشركات خلال الفترة المختارة."
        actions={
          <a href={`/admin/reports/csv?${qs}`} className={btn("secondary")}>
            <Download className="size-4" /> تصدير CSV
          </a>
        }
      />

      <form className="mb-6 flex flex-wrap items-end gap-3 rounded-m border border-line bg-surface p-3">
        <Field label="من"><Input type="date" name="from" defaultValue={range.from} className="num" /></Field>
        <Field label="إلى"><Input type="date" name="to" defaultValue={range.to} className="num" /></Field>
        <button className={btn("secondary")}>تطبيق</button>
        <Link href="/admin/reports" className={btn("ghost")}>آخر 30 يوماً</Link>
      </form>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="مشاهدات الإعلانات" value={<Num>{fmtNum(d.totalViews)}</Num>} hint="الإجمالي منذ البداية، غير مقيّد بالفترة" icon={Eye} />
        <Stat label="الطلبات" value={<Num>{fmtNum(d.leads)}</Num>} hint={<>تحويل المشاهدات <Num>{d.viewsToLeadsPct}%</Num></>} icon={Inbox} />
        <Stat label="المعاينات" value={<Num>{fmtNum(d.viewings)}</Num>} hint={<>من الطلبات <Num>{d.leadsToViewingsPct}%</Num></>} icon={CalendarCheck} />
        <Stat label="شركات مقبولة" value={<Num>{d.agencies}</Num>} hint={<><Num>{fmtNum(d.listings)}</Num> إعلان فعّال</>} icon={Building} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="الطلبات حسب القناة"><Bars rows={d.byChannel} /></Card>
        <Card title="المعاينات حسب الحالة"><Bars rows={d.byStatus} /></Card>
      </div>

      <section className="mt-6">
        <h2 className="mb-3 text-body font-semibold text-ink">أكثر 5 شركات طلبات في الفترة</h2>
        {d.topAgencies.length === 0 ? (
          <div className="rounded-m border border-line bg-surface">
            <EmptyState icon={Inbox} title="لا طلبات في هذه الفترة" description="جرّب توسيع الفترة الزمنية." />
          </div>
        ) : (
          <Table>
            <thead><tr><Th>#</Th><Th>الشركة</Th><Th className="text-center">الطلبات</Th></tr></thead>
            <tbody>
              {d.topAgencies.map((a, i) => (
                <tr key={a.id}>
                  <Td><Num className="text-slate">{i + 1}</Num></Td>
                  <Td><Link href={`/admin/agencies/${a.id}`} className="font-medium text-ink hover:text-petrol">{a.nameAr}</Link></Td>
                  <Td className="text-center"><Num className="font-medium">{a.leads}</Num></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </section>
    </>
  );
}

function Bars({ rows }: { rows: { label: string; n: number }[] }) {
  const total = rows.reduce((s, r) => s + r.n, 0);
  const max = Math.max(1, ...rows.map((r) => r.n));
  if (total === 0) return <p className="py-6 text-center text-caption text-slate">لا بيانات في هذه الفترة</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[120px_1fr_72px] items-center gap-3 text-caption">
          <span className="truncate text-slate">{r.label}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-paper">
            <span className="block h-full rounded-full bg-petrol" style={{ width: `${(r.n / max) * 100}%` }} />
          </span>
          <span className="text-end"><Num className="font-medium text-ink">{r.n}</Num> <Num className="text-slate">({Math.round((r.n / total) * 100)}%)</Num></span>
        </li>
      ))}
    </ul>
  );
}
