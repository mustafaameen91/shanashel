import Link from "next/link";
import { ArrowDown, HandCoins, Inbox, Percent, Trophy, Users } from "lucide-react";
import type { Track } from "@prisma/client";
import { requireAgency, MANAGERS } from "@/lib/session";
import { fmtCompact, fmtNum } from "@/lib/money";
import { roleLabel, trackLabel } from "@/lib/labels";
import { fmtSeconds, loadTeam, parseRange, rangeLabel, rangeQuery } from "@/lib/reports";
import { Avatar, Card, EmptyState, Num, PageHeader, Stat, Table, Td, Th, cx } from "@/components/ui";
import { Chips, ExportLinks, RangeForm, qs } from "../_ui";

const SORTS = {
  leads: "الطلبات", conversion: "التحويل", open: "مفتوحة", won: "رابحة", lost: "خاسرة",
  pipelineValue: "قيمة المفتوحة", wonValue: "قيمة الرابحة", bounces: "فاتته المهلة", activities: "النشاطات", slaPct: "ضمن المهلة",
} as const;
type SortKey = keyof typeof SORTS;

export default async function TeamReportPage({ searchParams }: PageProps<"/app/reports/team">) {
  const user = await requireAgency(MANAGERS);
  const sp = await searchParams;
  const range = parseRange(sp);
  const track: Track | undefined = sp.track === "SALE" || sp.track === "RENT" ? sp.track : undefined;
  const sort: SortKey = typeof sp.sort === "string" && sp.sort in SORTS ? (sp.sort as SortKey) : "won";
  const { rows, totals } = await loadTeam(user.agencyId, range, track);
  const sorted = [...rows].sort((a, b) => (b[sort] ?? -1) - (a[sort] ?? -1) || b.leads - a.leads);
  const base = { ...range, track };
  const href = (extra: Record<string, string | undefined>) => `/app/reports/team?${qs({ ...base, sort, ...extra })}`;
  const maxWon = Math.max(1, ...rows.map((r) => r.won));
  const winners = [...rows].filter((r) => r.won > 0).sort((a, b) => b.won - a.won || b.wonValue - a.wonValue);

  return (
    <>
      <PageHeader
        title="أداء الفريق"
        description={<>الطلبات والصفقات لكل شخص · {rangeLabel(range)}</>}
        actions={<ExportLinks href={`/app/reports/team/export?${qs(base)}`} formats={["xlsx", "csv"]} />}
      />
      <RangeForm action="/app/reports/team" range={range} keep={{ track, sort }}>
        <div>
          <span className="mb-1.5 block text-caption font-medium text-ink">المسار</span>
          <Chips
            active={track ?? "all"}
            items={[
              { key: "all", label: "الكل", href: href({ track: undefined }) },
              { key: "SALE", label: trackLabel.SALE, href: href({ track: "SALE" }) },
              { key: "RENT", label: trackLabel.RENT, href: href({ track: "RENT" }) },
            ]}
          />
        </div>
      </RangeForm>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="الطلبات" icon={Inbox} value={<Num>{fmtNum(totals.leads)}</Num>} hint={totals.unassigned ? <><Num>{totals.unassigned}</Num> غير مُسند</> : undefined} />
        <Stat label="نسبة التحويل" icon={Percent} value={totals.conversion == null ? <span className="text-slate">-</span> : <Num>{`${totals.conversion}%`}</Num>} hint={<><Num>{totals.won}</Num> رابحة من <Num>{totals.won + totals.lost}</Num> مغلقة</>} />
        <Stat label="قيمة الصفقات المفتوحة" icon={HandCoins} value={fmtCompact(totals.pipelineValue)} hint={<><Num>{totals.open}</Num> طلب مفتوح</>} />
        <Stat label="قيمة الصفقات الرابحة" icon={Trophy} value={fmtCompact(totals.wonValue)} hint={<><Num>{totals.won}</Num> صفقة</>} />
      </div>

      <Card className="mt-6" title="الصفقات الرابحة حسب الشخص" actions={<span className="text-caption text-slate">عدد الصفقات · قيمتها</span>}>
        {winners.length === 0 ? (
          <EmptyState icon={Trophy} title="لا صفقات رابحة في هذه الفترة" description="جرّب فترة أطول أو مساراً آخر." />
        ) : (
          <ul className="space-y-2.5">
            {winners.map((r) => (
              <li key={r.id} className="grid grid-cols-[8rem_1fr_7rem] items-center gap-3 text-caption" title={`${r.name}: ${r.won} صفقة بقيمة ${fmtNum(r.wonValue)} د.ع`}>
                <span className="truncate text-ink">{r.name}</span>
                <div className="h-3">
                  <div className="h-full rounded-e-[4px] bg-petrol" style={{ width: `${(r.won / maxWon) * 100}%` }} />
                </div>
                <span className="text-end"><Num className="font-medium text-ink">{r.won}</Num> <span className="text-slate">· <Num>{fmtCompact(r.wonValue)}</Num></span></span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <section className="mt-6">
        {rows.length === 0 ? (
          <Card>
            <EmptyState icon={Users} title="لا يوجد أعضاء فعّالون" description="أضف الوكلاء من صفحة الأشخاص." />
          </Card>
        ) : (
          <Table className="[&_table]:min-w-[1100px]">
            <thead>
              <tr>
                <Th>الشخص</Th>
                <Th className="text-end">
                  <SortLink k="leads" sort={sort} href={href} />
                </Th>
                <Th className="text-end">محوَّلة</Th>
                {(Object.keys(SORTS) as SortKey[]).filter((k) => k !== "leads").map((k) => (
                  <Th key={k} className="text-end"><SortLink k={k} sort={sort} href={href} /></Th>
                ))}
                <Th className="text-end">متوسط الرد</Th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((r) => (
                <tr key={r.id}>
                  <Td>
                    <Link href={`/app/reports/team/${r.id}?${rangeQuery(range)}`} className="flex items-center gap-2.5 hover:text-petrol">
                      <Avatar name={r.name} size="sm" />
                      <span>
                        <span className="block font-medium text-ink">{r.name}</span>
                        <span className="text-micro text-slate">{roleLabel[r.role]}</span>
                      </span>
                    </Link>
                  </Td>
                  <Td className="text-end"><Num>{r.leads}</Num></Td>
                  <Td className="text-end"><Num>{r.converted}</Num></Td>
                  <Td className="text-end"><Num>{r.conversion == null ? "-" : `${r.conversion}%`}</Num></Td>
                  <Td className="text-end"><Num>{r.open}</Num></Td>
                  <Td className="text-end"><Num className={r.won ? "font-medium text-gain" : "text-slate"}>{r.won}</Num></Td>
                  <Td className="text-end"><Num className={r.lost ? "text-ink" : "text-slate"}>{r.lost}</Num></Td>
                  <Td className="text-end"><Num>{fmtNum(r.pipelineValue)}</Num></Td>
                  <Td className="text-end"><Num className="font-medium text-ink">{fmtNum(r.wonValue)}</Num></Td>
                  <Td className="text-end"><Num className={r.bounces ? "font-medium text-flag" : "text-slate"}>{r.bounces}</Num></Td>
                  <Td className="text-end"><Num>{r.activities}</Num></Td>
                  <Td className="text-end"><Num className={cx(r.slaPct != null && r.slaPct < 50 && "text-flag")}>{r.slaPct == null ? "-" : `${r.slaPct}%`}</Num></Td>
                  <Td className="text-end"><Num className="text-slate">{fmtSeconds(r.avgResponse)}</Num></Td>
                </tr>
              ))}
              <tr className="bg-paper font-semibold">
                <Td>المجموع</Td>
                <Td className="text-end"><Num>{totals.leads}</Num></Td>
                <Td className="text-end"><Num>{totals.converted}</Num></Td>
                <Td className="text-end"><Num>{totals.conversion == null ? "-" : `${totals.conversion}%`}</Num></Td>
                <Td className="text-end"><Num>{totals.open}</Num></Td>
                <Td className="text-end"><Num>{totals.won}</Num></Td>
                <Td className="text-end"><Num>{totals.lost}</Num></Td>
                <Td className="text-end"><Num>{fmtNum(totals.pipelineValue)}</Num></Td>
                <Td className="text-end"><Num>{fmtNum(totals.wonValue)}</Num></Td>
                <Td className="text-end"><Num>{totals.bounces}</Num></Td>
                <Td className="text-end"><Num>{totals.activities}</Num></Td>
                <Td />
                <Td />
              </tr>
            </tbody>
          </Table>
        )}
        <p className="mt-2 max-w-4xl text-micro text-slate">
          الطلبات = المُسندة للشخص والمُنشأة في الفترة. محوَّلة = منها ما وصل مرحلة الربح. التحويل = الرابحة ÷ (الرابحة + الخاسرة) المغلقة في الفترة.
          قيمة المفتوحة = مجموع قيمة الصفقة على الطلبات المفتوحة. فاتته المهلة = طلبات سُحبت منه تلقائياً لانتهاء مهلة الرد. ضمن المهلة = نسبة الطلبات التي رُدّ عليها قبل انتهاء المهلة.
        </p>
      </section>
    </>
  );
}

function SortLink({ k, sort, href }: { k: SortKey; sort: SortKey; href: (e: Record<string, string>) => string }) {
  return (
    <Link href={href({ sort: k })} className={cx("inline-flex items-center gap-1 hover:text-ink", sort === k && "font-semibold text-ink")} aria-sort={sort === k ? "descending" : undefined}>
      {SORTS[k]} {sort === k && <ArrowDown className="size-3" />}
    </Link>
  );
}
