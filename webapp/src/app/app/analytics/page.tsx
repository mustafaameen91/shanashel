import Link from "next/link";
import { BadgeDollarSign, Banknote, ChartColumn, Filter, HandCoins, Inbox, Landmark, Percent, Timer, Users } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, isFinance } from "@/lib/session";
import { fmtCompact, fmtIqd, fmtNum, num, round2 } from "@/lib/money";
import { fmtDate } from "@/lib/format";
import { sourceLabel, splitRoleLabel, stageTone } from "@/lib/labels";
import { Avatar, Card, EmptyState, LinkButton, Num, PageHeader, Stat, Table, Td, Th, cx } from "@/components/ui";
import { ColumnChart, type ColumnDatum } from "@/components/charts/ColumnChart";
import type { EnquiryChannel, LeadSource, ViewingStatus } from "@prisma/client";
import { channelLabel, viewingStatusLabel } from "@/lib/labels";
import { parseRange, rangeQuery, type Range } from "@/lib/reports";
import { ExportLinks, RangeForm } from "../reports/_ui";
import { Eye } from "lucide-react";

const PERIODS = {
  d30: "آخر 30 يوماً",
  m3: "آخر 3 أشهر",
  m6: "آخر 6 أشهر",
  ytd: "هذه السنة",
} as const;
type PeriodKey = keyof typeof PERIODS;

const DAY = 86_400_000;

/** Current window [start, end] and the equal window right before it. */
function windowFor(key: PeriodKey, now: Date) {
  const end = now;
  let start: Date;
  if (key === "d30") start = new Date(now.getTime() - 30 * DAY);
  else if (key === "ytd") start = new Date(now.getFullYear(), 0, 1);
  else start = new Date(now.getFullYear(), now.getMonth() - (key === "m3" ? 3 : 6), now.getDate());
  const span = end.getTime() - start.getTime();
  return { start, end, prevStart: new Date(start.getTime() - span), prevEnd: start };
}

/** A custom from/to window and the equal window right before it. */
function customWindow(r: Range, now: Date) {
  const end = r.to ? new Date(`${r.to}T23:59:59.999`) : now;
  const start = r.from ? new Date(`${r.from}T00:00:00`) : new Date(end.getFullYear(), end.getMonth(), 1);
  const span = end.getTime() - start.getTime();
  return { start, end, prevStart: new Date(start.getTime() - span), prevEnd: start };
}

/** Buckets for the sales chart: weeks for 30 days, calendar months otherwise. */
function bucketsFor(key: PeriodKey, start: Date, end: Date) {
  const out: { from: Date; to: Date; label: string; hint: string }[] = [];
  if (key === "d30") {
    for (let t = end.getTime(); t > start.getTime(); t -= 7 * DAY) {
      const from = new Date(Math.max(start.getTime(), t - 7 * DAY));
      out.unshift({ from, to: new Date(t), label: fmtDayMonth(from), hint: `أسبوع ${fmtDate(from)}` });
    }
    return out;
  }
  const monthFmt = new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { month: "short" });
  const longFmt = new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { month: "long", year: "numeric" });
  for (let d = new Date(start.getFullYear(), start.getMonth(), 1); d <= end; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
    out.push({ from: d, to: new Date(d.getFullYear(), d.getMonth() + 1, 1), label: monthFmt.format(d), hint: longFmt.format(d) });
  }
  return out;
}
const fmtDayMonth = (d: Date) => new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { day: "numeric", month: "short" }).format(d);

const inRange = (d: Date | null | undefined, from: Date, to: Date) => !!d && d >= from && d < to;
const sum = (xs: number[]) => round2(xs.reduce((a, b) => a + b, 0));
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : null);

function fmtMinutes(seconds: number | null) {
  if (seconds == null) return "—";
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m} د`;
  return `${Math.floor(m / 60)} س ${m % 60} د`;
}

/** Relative change, coloured by whether up is good. Null when there is nothing to compare. */
function delta(cur: number | null, prev: number | null, upIsGood = true) {
  if (cur == null || prev == null) return undefined;
  if (prev === 0) return cur === 0 ? undefined : { value: "جديد", positive: upIsGood };
  const change = Math.round(((cur - prev) / Math.abs(prev)) * 100);
  if (change === 0) return { value: "0%", positive: true };
  return { value: `${change > 0 ? "+" : ""}${change}%`, positive: change > 0 === upIsGood };
}
/** Change in percentage points, for rates. */
function pointsDelta(cur: number | null, prev: number | null) {
  if (cur == null || prev == null) return undefined;
  const d = cur - prev;
  return { value: `${d > 0 ? "+" : ""}${d} نقطة`, positive: d >= 0 };
}

export default async function AnalyticsPage({ searchParams }: PageProps<"/app/analytics">) {
  const user = await requireAgency(["AGENCY_OWNER", "MANAGER", "ACCOUNTANT"]);
  const a = user.agencyId;
  const finance = isFinance(user.role);
  const sp = await searchParams;
  const range = parseRange(sp);
  const custom = !!(range.from || range.to);
  const preset: PeriodKey = typeof sp.period === "string" && sp.period in PERIODS ? (sp.period as PeriodKey) : "m3";
  const now = new Date();
  const { start, end, prevStart, prevEnd } = custom ? customWindow(range, now) : windowFor(preset, now);
  // Custom ranges up to ~6 weeks chart weekly, longer ones monthly (same as the presets).
  const period: PeriodKey = custom ? (end.getTime() - start.getTime() <= 45 * DAY ? "d30" : "m6") : preset;

  // shortcut: loads the two windows into memory and aggregates in JS; fine for an office's volume, move to SQL groupBy past ~50k leads.
  const [leads, closedLeads, stages, sales, viewings, people, openSplits, devOpen] = await Promise.all([
    prisma.lead.findMany({
      where: { agencyId: a, createdAt: { gte: prevStart, lte: end } },
      select: {
        createdAt: true, source: true, agentId: true, slaDueAt: true, respondedAt: true, responseTimeSeconds: true,
        stage: { select: { sort: true, isWon: true, isLost: true } },
      },
    }),
    // Conversion counts leads by the date they were closed, not created. Older won leads may lack closedAt, so updatedAt stands in.
    prisma.lead.findMany({
      where: {
        agencyId: a,
        stage: { OR: [{ isWon: true }, { isLost: true }] },
        OR: [{ closedAt: { gte: prevStart, lte: end } }, { closedAt: null, updatedAt: { gte: prevStart, lte: end } }],
      },
      select: { agentId: true, source: true, closedAt: true, updatedAt: true, stage: { select: { isWon: true } } },
    }),
    prisma.leadStage.findMany({ where: { agencyId: a, isLost: false }, orderBy: { sort: "asc" } }),
    finance
      ? prisma.sale.findMany({
          where: { agencyId: a, status: "CONFIRMED", saleDate: { gte: prevStart, lte: end } },
          select: {
            saleDate: true, totalPriceIqd: true, netCommissionIqd: true, companyShareIqd: true,
            splits: { where: { role: "AGENT" }, select: { userId: true, amountIqd: true, payments: { select: { amountIqd: true } } } },
          },
        })
      : [],
    prisma.viewing.groupBy({
      by: ["agentId"],
      where: { agencyId: a, status: "COMPLETED", scheduledAt: { gte: start, lte: end } },
      _count: true,
    }),
    prisma.user.findMany({
      where: { agencyId: a, isActive: true, role: { in: ["AGENT", "MANAGER", "AGENCY_OWNER"] } },
      select: { id: true, name: true, role: true },
      orderBy: { name: "asc" },
    }),
    finance
      ? prisma.commissionSplit.findMany({
          where: { agencyId: a, paidAt: null, sale: { status: "CONFIRMED" } },
          select: {
            id: true, role: true, recipientName: true, amountIqd: true,
            user: { select: { name: true } },
            sale: { select: { id: true, refNo: true, saleDate: true } },
            payments: { select: { amountIqd: true } },
          },
        })
      : [],
    finance
      ? prisma.sale.findMany({
          where: { agencyId: a, status: "CONFIRMED", devCommissionStatus: { not: "RECEIVED" } },
          select: {
            id: true, refNo: true, saleDate: true, commissionIqd: true, adminFeeIqd: true,
            project: { select: { nameAr: true, developer: { select: { name: true } } } },
            customer: { select: { name: true } },
            receipts: { select: { amountIqd: true } },
          },
          orderBy: { saleDate: "asc" },
        })
      : [],
  ]);

  // ── Marketplace (old Shnasheel AnalyticsView) ─────────────────────────────
  const curWindow = { gte: start, lte: end };
  const [viewsAgg, listingLeadsAll, listingLeads, byChannel, viewingsByStatus, topListings] = await Promise.all([
    prisma.listing.aggregate({ where: { agencyId: a }, _sum: { viewsCount: true } }),
    prisma.lead.count({ where: { agencyId: a, source: "LISTING" } }),
    prisma.lead.count({ where: { agencyId: a, source: "LISTING", createdAt: curWindow } }),
    prisma.lead.groupBy({ by: ["channel"], where: { agencyId: a, source: "LISTING", createdAt: curWindow }, _count: { _all: true } }),
    prisma.viewing.groupBy({ by: ["status"], where: { agencyId: a, createdAt: curWindow }, _count: { _all: true } }),
    prisma.listing.findMany({
      where: { agencyId: a },
      select: { id: true, titleAr: true, viewsCount: true, _count: { select: { leads: true } } },
      orderBy: [{ viewsCount: "desc" }],
      take: 50,
    }),
  ]);
  const views = viewsAgg._sum.viewsCount ?? 0;
  const viewingsTotal = viewingsByStatus.reduce((t, v) => t + v._count._all, 0);
  const channels = (["CALL", "WHATSAPP", "MESSAGE"] as EnquiryChannel[]).map((c) => ({ c, n: byChannel.find((x) => x.channel === c)?._count._all ?? 0 }));
  const noChannel = byChannel.find((x) => x.channel == null)?._count._all ?? 0;
  const maxChannel = Math.max(1, ...channels.map((c) => c.n), noChannel);
  const top5 = topListings.sort((x, y) => y.viewsCount + y._count.leads - (x.viewsCount + x._count.leads)).slice(0, 5);

  // ── KPIs ──────────────────────────────────────────────────────────────────
  const cur = leads.filter((l) => inRange(l.createdAt, start, new Date(end.getTime() + 1)));
  const prev = leads.filter((l) => inRange(l.createdAt, prevStart, prevEnd));
  const closedIn = (from: Date, to: Date) => closedLeads.filter((l) => inRange(l.closedAt ?? l.updatedAt, from, to));
  const closedCur = closedIn(start, new Date(end.getTime() + 1));
  const leadKpis = (ls: typeof leads, cl: typeof closedLeads) => {
    const won = cl.filter((l) => l.stage.isWon).length;
    const closed = cl.length;
    return {
      count: ls.length,
      conv: pct(won, closed),
      won,
      closed,
      resp: avg(ls.flatMap((l) => (l.responseTimeSeconds != null ? [l.responseTimeSeconds] : []))),
    };
  };
  const k = leadKpis(cur, closedCur);
  const kp = leadKpis(prev, closedIn(prevStart, prevEnd));

  const curSales = sales.filter((s) => inRange(s.saleDate, start, new Date(end.getTime() + 1)));
  const prevSales = sales.filter((s) => inRange(s.saleDate, prevStart, prevEnd));
  const money = (ss: typeof sales) => ({
    value: sum(ss.map((s) => num(s.totalPriceIqd))),
    net: sum(ss.map((s) => num(s.netCommissionIqd))),
    company: sum(ss.map((s) => num(s.companyShareIqd))),
  });
  const m = money(curSales);
  const mp = money(prevSales);

  // ── Sales chart ───────────────────────────────────────────────────────────
  const buckets = bucketsFor(period, start, end);
  const countSeries: ColumnDatum[] = buckets.map((b) => ({
    label: b.label,
    hint: b.hint,
    value: curSales.filter((s) => inRange(s.saleDate, b.from, b.to)).length,
  }));
  const commissionSeries: ColumnDatum[] = buckets.map((b) => ({
    label: b.label,
    hint: b.hint,
    value: sum(curSales.filter((s) => inRange(s.saleDate, b.from, b.to)).map((s) => num(s.netCommissionIqd))),
  }));

  // ── Lead sources ──────────────────────────────────────────────────────────
  const bySource = new Map<LeadSource, { leads: number; won: number; closed: number }>();
  // Leads by creation date, wins by close date (same rule as the conversion KPI).
  for (const l of cur) {
    const r = bySource.get(l.source) ?? { leads: 0, won: 0, closed: 0 };
    r.leads++;
    bySource.set(l.source, r);
  }
  for (const l of closedCur) {
    const r = bySource.get(l.source) ?? { leads: 0, won: 0, closed: 0 };
    r.closed++;
    if (l.stage.isWon) r.won++;
    bySource.set(l.source, r);
  }
  const sources = [...bySource.entries()].map(([source, r]) => ({ source, ...r })).sort((x, y) => y.leads - x.leads || y.won - x.won);
  const maxSource = Math.max(1, ...sources.map((s) => Math.max(s.leads, s.won)));

  // ── Funnel ────────────────────────────────────────────────────────────────
  // Everyone enters at the first stage; later steps count leads that are at or past that stage.
  // Lost leads only count in the first step (where they dropped out is not recorded).
  // Both tracks have their own stage sets; merge same-named stages into one step.
  const funnel = stages.filter((s, i, arr) => arr.findIndex((x) => x.name === s.name) === i).map((s, i) => ({
    id: s.id,
    name: s.name,
    color: s.color,
    isWon: s.isWon,
    reached: i === 0 ? cur.length : cur.filter((l) => !l.stage.isLost && l.stage.sort >= s.sort).length,
  }));
  const lostCount = cur.filter((l) => l.stage.isLost).length;

  // ── Team ──────────────────────────────────────────────────────────────────
  const viewingsBy = new Map(viewings.map((v) => [v.agentId, v._count]));
  const team = people
    .map((p) => {
      const mine = cur.filter((l) => l.agentId === p.id);
      const withSla = mine.filter((l) => l.slaDueAt);
      const onTime = withSla.filter((l) => l.respondedAt && l.respondedAt <= l.slaDueAt!).length;
      const splits = curSales.flatMap((s) => s.splits.filter((sp) => sp.userId === p.id));
      const credited = sum(splits.map((sp) => num(sp.amountIqd)));
      const paid = sum(splits.map((sp) => Math.min(num(sp.amountIqd), sum(sp.payments.map((x) => num(x.amountIqd))))));
      return {
        ...p,
        leads: mine.length,
        sla: pct(onTime, withSla.length),
        resp: avg(mine.flatMap((l) => (l.responseTimeSeconds != null ? [l.responseTimeSeconds] : []))),
        viewings: viewingsBy.get(p.id) ?? 0,
        won: closedCur.filter((l) => l.agentId === p.id && l.stage.isWon).length,
        credited,
        paid,
        outstanding: round2(credited - paid),
      };
    })
    .filter((r) => r.role === "AGENT" || r.leads || r.viewings || r.credited)
    .sort((x, y) => y.credited - x.credited || y.won - x.won || y.leads - x.leads);

  // ── Outstanding ───────────────────────────────────────────────────────────
  const owed = openSplits
    .map((s) => ({ ...s, remaining: round2(num(s.amountIqd) - sum(s.payments.map((p) => num(p.amountIqd)))) }))
    .filter((s) => s.remaining > 0)
    .sort((x, y) => y.remaining - x.remaining);
  const owedTotal = sum(owed.map((s) => s.remaining));
  const toCollect = devOpen
    .map((s) => ({ ...s, remaining: round2(num(s.commissionIqd) - num(s.adminFeeIqd) - sum(s.receipts.map((r) => num(r.amountIqd)))) }))
    .filter((s) => s.remaining > 0);
  const toCollectTotal = sum(toCollect.map((s) => s.remaining));

  const periodHint = "عن الفترة السابقة";

  return (
    <>
      <PageHeader
        title="التحليلات والتقارير"
        description={
          <>
            أداء {user.agency.nameAr} من <bdi>{fmtDate(start)}</bdi> إلى <bdi>{fmtDate(end)}</bdi>، مقارنةً بالفترة المماثلة التي سبقتها.
          </>
        }
        actions={
          <>
          <ExportLinks href={`/app/analytics/export?${custom ? rangeQuery(range) : `period=${preset}`}`} formats={["csv"]} />
          <nav aria-label="الفترة" className="flex rounded-s border border-line bg-surface p-0.5">
            {(Object.keys(PERIODS) as PeriodKey[]).map((key) => (
              <Link
                key={key}
                href={`/app/analytics?period=${key}`}
                aria-current={!custom && key === preset ? "page" : undefined}
                className={cx(
                  "whitespace-nowrap rounded-[calc(var(--radius-s)-2px)] px-3 py-1.5 text-caption transition-colors",
                  !custom && key === preset ? "bg-petrol font-medium text-white" : "text-slate hover:bg-petrol/5 hover:text-ink",
                )}
              >
                {PERIODS[key]}
              </Link>
            ))}
          </nav>
          </>
        }
      />
      <RangeForm action="/app/analytics" range={range} />

      {/* 1. KPIs */}
      <div className={cx("grid grid-cols-2 gap-3", finance ? "lg:grid-cols-3 2xl:grid-cols-6" : "lg:grid-cols-3")}>
        <Stat label="الطلبات الواردة" icon={Inbox} value={<Num>{fmtNum(k.count)}</Num>} delta={delta(k.count, kp.count)} hint={periodHint} />
        <Stat
          label="نسبة التحويل"
          icon={Percent}
          value={k.conv == null ? <span className="text-slate">—</span> : <Num>{`${k.conv}%`}</Num>}
          delta={pointsDelta(k.conv, kp.conv)}
          hint={k.closed ? <><Num>{k.won}</Num> رابحة من <Num>{k.closed}</Num> مغلقة</> : "لا طلبات مغلقة بعد"}
        />
        <Stat
          label="متوسط وقت الرد"
          icon={Timer}
          value={k.resp == null ? <span className="text-slate">—</span> : <><Num>{Math.round(k.resp / 60)}</Num> <span className="text-body font-normal text-slate">دقيقة</span></>}
          delta={delta(k.resp, kp.resp, false)}
          hint={periodHint}
        />
        {finance && (
          <>
            <Stat label="قيمة المبيعات المؤكدة" icon={Landmark} value={fmtCompact(m.value)} delta={delta(m.value, mp.value)} hint={<><Num>{curSales.length}</Num> صفقة</>} />
            <Stat label="صافي العمولة" icon={HandCoins} value={fmtCompact(m.net)} delta={delta(m.net, mp.net)} hint={periodHint} />
            <Stat label="حصة الشركة" icon={BadgeDollarSign} value={fmtCompact(m.company)} delta={delta(m.company, mp.company)} hint={periodHint} />
          </>
        )}
      </div>

      {/* 2. Sales & commission */}
      {finance && (
        <Card
          className="mt-6"
          title="المبيعات والعمولة"
          actions={<span className="text-caption text-slate">{period === "d30" ? "أسبوعياً" : "شهرياً"} · المبيعات المؤكدة فقط</span>}
        >
          {curSales.length === 0 ? (
            <EmptyState
              icon={ChartColumn}
              title="لا مبيعات مؤكدة في هذه الفترة"
              description="عند تأكيد أي عملية بيع من المحاسب ستظهر هنا مع عمولتها."
              action={<LinkButton href="/app/sales" variant="secondary">فتح المبيعات</LinkButton>}
            />
          ) : (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
              <figure>
                <figcaption className="mb-3 flex items-baseline justify-between gap-2">
                  <span className="text-caption font-medium text-ink">عدد الصفقات</span>
                  <span className="text-caption text-slate">المجموع <Num className="font-medium text-ink">{curSales.length}</Num></span>
                </figcaption>
                <ColumnChart data={countSeries} kind="count" seriesLabel="صفقة" color="var(--color-petrol)" />
              </figure>
              <figure>
                <figcaption className="mb-3 flex items-baseline justify-between gap-2">
                  <span className="text-caption font-medium text-ink">صافي العمولة (د.ع)</span>
                  <span className="text-caption text-slate">المجموع <Num className="font-medium text-ink">{fmtIqd(m.net)}</Num></span>
                </figcaption>
                <ColumnChart data={commissionSeries} kind="iqd" seriesLabel="صافي العمولة" color="var(--color-petrolDeep)" />
              </figure>
            </div>
          )}
        </Card>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* 3. Lead sources */}
        <Card
          title="مصادر الطلبات"
          actions={
            <span className="flex items-center gap-3 text-caption text-slate" aria-hidden>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-3 rounded-[2px] bg-petrol/25" /> واردة</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-3 rounded-[2px] bg-petrolDeep" /> رابحة</span>
            </span>
          }
        >
          {sources.length === 0 ? (
            <EmptyState icon={Filter} title="لا طلبات في هذه الفترة" description="جرّب فترة أطول، أو أضف طلباً جديداً من صفحة الطلبات." action={<LinkButton href="/app/leads" variant="secondary">الطلبات الواردة</LinkButton>} />
          ) : (
            <table className="w-full table-fixed text-caption">
              <thead>
                <tr className="text-slate">
                  <th className="w-24 pb-2 text-start font-normal sm:w-32">المصدر</th>
                  <th className="pb-2 font-normal"><span className="sr-only">الرسم</span></th>
                  <th className="w-12 pb-2 text-end font-normal">واردة</th>
                  <th className="w-12 pb-2 text-end font-normal">رابحة</th>
                  <th className="w-14 pb-2 text-end font-normal">التحويل</th>
                </tr>
              </thead>
              <tbody>
                {sources.map((s) => {
                  const rate = pct(s.won, s.closed);
                  const span = Math.max(s.leads, s.won);
                  return (
                    <tr key={s.source} title={`${sourceLabel[s.source]}: ${s.leads} طلب وارد، ${s.won} رابح من ${s.closed} مغلق`}>
                      <td className="truncate py-2 pe-3 text-ink">{sourceLabel[s.source]}</td>
                      <td className="py-2">
                        <div className="relative h-3 rounded-e-[4px]" style={{ width: `${(span / maxSource) * 100}%` }}>
                          <div className="absolute inset-0 rounded-e-[4px] bg-petrol/25" />
                          {s.won > 0 && (
                            <div className="absolute inset-y-0 start-0 rounded-e-[4px] border-e-2 border-surface bg-petrolDeep" style={{ width: `${(s.won / span) * 100}%` }} />
                          )}
                        </div>
                      </td>
                      <td className="py-2 text-end"><Num className="font-medium text-ink">{s.leads}</Num></td>
                      <td className="py-2 text-end"><Num className="text-ink">{s.won}</Num></td>
                      <td className="py-2 text-end">{rate == null ? <span className="text-slate">—</span> : <Num className={cx(rate ? "text-ink" : "text-slate")}>{`${rate}%`}</Num>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {sources.length > 0 && (
            <p className="mt-4 border-t border-line pt-3 text-caption text-slate">التحويل = الرابحة من الطلبات التي أُغلقت خلال الفترة.</p>
          )}
        </Card>

        {/* 4. Funnel */}
        <Card title="التحويل بين المراحل" actions={<span className="text-caption text-slate">طلبات هذه الفترة</span>}>
          {cur.length === 0 || funnel.length === 0 ? (
            <EmptyState icon={Filter} title="لا بيانات للمراحل" description="ستظهر نسب الانتقال بين المراحل عند وصول طلبات في هذه الفترة." />
          ) : (
            <>
              <ol>
                {funnel.map((s, i) => {
                  const step = i > 0 ? pct(s.reached, funnel[i - 1].reached) : null;
                  return (
                    <li key={s.id}>
                      {i > 0 && (
                        <div className="flex items-center gap-2 py-1.5 ps-[7.5rem] text-micro text-slate sm:ps-[8.5rem]">
                          <span className="h-3 border-s border-dashed border-line" aria-hidden />
                          انتقل <Num className="font-medium text-ink">{`${step ?? 0}%`}</Num>
                        </div>
                      )}
                      <div className="grid grid-cols-[7rem_1fr_2.5rem] items-center gap-2 sm:grid-cols-[8rem_1fr_3rem]">
                        <span className="flex min-w-0 items-center gap-2 text-caption text-ink">
                          <span className={cx("size-2 shrink-0 rounded-full", stageTone[s.color]?.dot ?? "bg-slate")} />
                          <span className="truncate">{s.name}</span>
                        </span>
                        <div className="h-3 rounded-full bg-paper">
                          <div
                            className={cx("h-full rounded-full", s.isWon ? "bg-gain" : "bg-petrol")}
                            style={{ width: `${Math.max(s.reached ? 2 : 0, (s.reached / funnel[0].reached) * 100)}%`, opacity: s.isWon ? 1 : 1 - i * 0.12 }}
                          />
                        </div>
                        <Num className="text-end text-caption font-medium text-ink">{s.reached}</Num>
                      </div>
                    </li>
                  );
                })}
              </ol>
              <p className="mt-4 border-t border-line pt-3 text-caption text-slate">
                من الطلب إلى الصفقة: <Num className="font-medium text-ink">{`${pct(funnel.at(-1)!.reached, funnel[0].reached) ?? 0}%`}</Num>
                {lostCount > 0 && <> · <Num>{lostCount}</Num> طلبات خاسرة محسوبة في المرحلة الأولى فقط</>}
              </p>
            </>
          )}
        </Card>
      </div>

      {/* 4b. Marketplace */}
      <section className="mt-6">
        <h2 className="mb-3 flex items-center gap-2 text-body font-semibold text-ink">
          <Eye className="size-4 text-slate" strokeWidth={1.75} /> منصة شناشيل
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="مشاهدات الإعلانات" icon={Eye} value={<Num>{fmtNum(views)}</Num>} hint="إجمالي منذ النشر" />
          <Stat label="طلبات من الإعلانات" icon={Inbox} value={<Num>{fmtNum(listingLeads)}</Num>} hint="في الفترة" />
          <Stat label="المشاهدات إلى طلبات" icon={Percent} value={views ? <Num>{`${round2((listingLeadsAll / views) * 100)}%`}</Num> : <span className="text-slate">-</span>} hint={<>منذ النشر: <Num>{fmtNum(listingLeadsAll)}</Num> طلب</>} />
          <Stat label="الطلبات إلى معاينات" icon={Percent} value={k.count ? <Num>{`${pct(viewingsTotal, k.count)}%`}</Num> : <span className="text-slate">-</span>} hint={<><Num>{viewingsTotal}</Num> معاينة في الفترة</>} />
        </div>
        <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
          <Card title="طلبات الإعلانات حسب القناة">
            {listingLeads === 0 ? (
              <EmptyState icon={Inbox} title="لا طلبات من الإعلانات في الفترة" />
            ) : (
              <ul className="space-y-3">
                {[...channels.map((c) => ({ key: c.c, label: channelLabel[c.c], n: c.n })), ...(noChannel ? [{ key: "none", label: "غير محدد", n: noChannel }] : [])].map((c) => (
                  <li key={c.key} className="grid grid-cols-[5rem_1fr_2.5rem] items-center gap-3 text-caption" title={`${c.label}: ${c.n}`}>
                    <span className="text-ink">{c.label}</span>
                    <div className="h-3"><div className="h-full rounded-e-[4px] bg-petrol" style={{ width: `${c.n ? Math.max(2, (c.n / maxChannel) * 100) : 0}%` }} /></div>
                    <Num className="text-end font-medium text-ink">{c.n}</Num>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="المعاينات حسب الحالة" bodyClassName="p-0">
            {viewingsTotal === 0 ? (
              <EmptyState title="لا معاينات في الفترة" />
            ) : (
              <ul className="divide-y divide-line">
                {viewingsByStatus.sort((x, y) => y._count._all - x._count._all).map((v) => (
                  <li key={v.status} className="flex items-center justify-between px-6 py-2.5 text-caption">
                    <span className="text-ink">{viewingStatusLabel[v.status as ViewingStatus]}</span>
                    <Num className="font-medium text-ink">{v._count._all}</Num>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="أفضل 5 إعلانات" actions={<span className="text-caption text-slate">مشاهدات + طلبات</span>} bodyClassName="p-0">
            {top5.length === 0 ? (
              <EmptyState title="لا إعلانات بعد" action={<LinkButton href="/app/listings" variant="secondary">الإعلانات</LinkButton>} />
            ) : (
              <ul className="divide-y divide-line">
                {top5.map((l) => (
                  <li key={l.id}>
                    <Link href={`/app/listings/${l.id}`} className="flex items-center gap-3 px-6 py-2.5 text-caption hover:bg-paper/70">
                      <span className="min-w-0 flex-1 truncate text-ink">{l.titleAr}</span>
                      <span className="flex items-center gap-1 text-slate"><Eye className="size-3.5" /><Num>{fmtNum(l.viewsCount)}</Num></span>
                      <span className="flex items-center gap-1 text-slate"><Users className="size-3.5" /><Num>{l._count.leads}</Num></span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </section>

      {/* 5. Team */}
      <section className="mt-6">
        <h2 className="mb-3 flex items-center gap-2 text-body font-semibold text-ink">
          <Users className="size-4 text-slate" strokeWidth={1.75} /> أداء الفريق
        </h2>
        {team.length === 0 ? (
          <Card>
            <EmptyState icon={Users} title="لا يوجد وكلاء بعد" description="أضف وكلاء المبيعات لترى أداء كل منهم هنا." action={<LinkButton href="/app/people" variant="secondary">إدارة الفريق</LinkButton>} />
          </Card>
        ) : (
          <Table className={finance ? "[&_table]:min-w-[960px]" : undefined}>
            <thead>
              <tr>
                <Th>الوكيل</Th>
                <Th className="text-end">الطلبات</Th>
                <Th className="text-end">الرد ضمن المهلة</Th>
                <Th className="text-end">متوسط الرد</Th>
                <Th className="text-end">معاينات تمّت</Th>
                <Th className="text-end">صفقات رابحة</Th>
                {finance && (
                  <>
                    <Th className="text-end">العمولة المستحقة</Th>
                    <Th className="text-end">المدفوع</Th>
                    <Th className="text-end">المتبقي</Th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {team.map((r) => (
                <tr key={r.id} className="hover:bg-paper/50">
                  <Td>
                    <span className="flex items-center gap-2.5">
                      <Avatar name={r.name} size="sm" />
                      <span className="whitespace-nowrap font-medium text-ink">{r.name}</span>
                    </span>
                  </Td>
                  <Td className="text-end"><Num>{r.leads}</Num></Td>
                  <Td className="text-end">
                    {r.sla == null ? (
                      <span className="text-slate">—</span>
                    ) : (
                      <span className="inline-flex items-center gap-2">
                        <span className="hidden h-1.5 w-12 overflow-hidden rounded-full bg-paper sm:block" aria-hidden>
                          <span className={cx("block h-full rounded-full", r.sla >= 80 ? "bg-gain" : r.sla >= 50 ? "bg-petrol" : "bg-flag")} style={{ width: `${r.sla}%` }} />
                        </span>
                        <Num className={cx("font-medium", r.sla < 50 ? "text-flag" : "text-ink")}>{`${r.sla}%`}</Num>
                      </span>
                    )}
                  </Td>
                  <Td className="text-end"><Num className={r.resp == null ? "text-slate" : undefined}>{fmtMinutes(r.resp)}</Num></Td>
                  <Td className="text-end"><Num>{r.viewings}</Num></Td>
                  <Td className="text-end"><Num className={r.won ? "font-medium text-ink" : "text-slate"}>{r.won}</Num></Td>
                  {finance && (
                    <>
                      <Td className="text-end"><Num className="font-medium text-ink">{fmtNum(r.credited)}</Num></Td>
                      <Td className="text-end"><Num className="text-slate">{fmtNum(r.paid)}</Num></Td>
                      <Td className="text-end"><Num className={r.outstanding > 0 ? "font-medium text-flag" : "text-slate"}>{fmtNum(r.outstanding)}</Num></Td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <p className="mt-2 text-micro text-slate">
          الطلبات والمعاينات ضمن الفترة المختارة. {finance && "العمولة = حصة الوكيل من المبيعات المؤكدة في الفترة، بالدينار العراقي."}
        </p>
      </section>

      {/* 6. Outstanding */}
      {finance && (
        <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
          <Card
            title="عمولات غير مدفوعة"
            actions={<span className="text-caption text-slate">المجموع <Num className="font-semibold text-flag">{fmtIqd(owedTotal)}</Num></span>}
            bodyClassName="p-0"
          >
            {owed.length === 0 ? (
              <EmptyState icon={Banknote} title="كل العمولات مدفوعة" description="لا توجد أرصدة مستحقة لأي مستفيد حالياً." />
            ) : (
              <ul className="divide-y divide-line">
                {owed.map((s) => {
                  const name = s.user?.name ?? s.recipientName ?? "مستفيد";
                  return (
                    <li key={s.id} className="flex items-center gap-3 px-5 py-3">
                      <Avatar name={name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-ink">{name}</p>
                        <p className="truncate text-caption text-slate">
                          {splitRoleLabel[s.role]} ·{" "}
                          <Link href={`/app/sales/${s.sale.id}`} className="text-petrol hover:underline">
                            <Num>{s.sale.refNo ?? "بيع"}</Num>
                          </Link>
                          {s.sale.saleDate && <> · <bdi>{fmtDate(s.sale.saleDate)}</bdi></>}
                        </p>
                      </div>
                      <div className="text-end">
                        <Num className="block font-medium text-ink">{fmtIqd(s.remaining)}</Num>
                        {s.remaining < num(s.amountIqd) && <span className="text-micro text-slate">من <Num>{fmtNum(s.amountIqd)}</Num></span>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card
            title="عمولة المطوّر قيد التحصيل"
            actions={<span className="text-caption text-slate">المجموع <Num className="font-semibold text-ink">{fmtIqd(toCollectTotal)}</Num></span>}
            bodyClassName="p-0"
          >
            {toCollect.length === 0 ? (
              <EmptyState icon={Landmark} title="تم تحصيل كل العمولات" description="استلمت الشركة عمولة المطوّر لكل المبيعات المؤكدة." />
            ) : (
              <ul className="divide-y divide-line">
                {toCollect.map((s) => (
                  <li key={s.id}>
                    <Link href={`/app/sales/${s.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-paper/70">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-ink">{s.project?.developer.name ?? s.customer.name}</p>
                        <p className="truncate text-caption text-slate">
                          <Num className="text-petrol">{s.refNo ?? "بيع"}</Num>
                          {s.project && <> · {s.project.nameAr}</>}
                          {s.saleDate && <> · <bdi>{fmtDate(s.saleDate)}</bdi></>}
                        </p>
                      </div>
                      <div className="text-end">
                        <Num className="block font-medium text-ink">{fmtIqd(s.remaining)}</Num>
                        {s.remaining < num(s.commissionIqd) - num(s.adminFeeIqd) && <span className="text-micro text-slate">من <Num>{fmtNum(num(s.commissionIqd) - num(s.adminFeeIqd))}</Num></span>}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
