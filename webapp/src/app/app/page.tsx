import Link from "next/link";
import {
  AlarmClock, AlertTriangle, ArrowLeft, Banknote, CalendarClock, ClipboardList, FilePen, HandCoins, Hourglass, Inbox, Landmark,
  ListChecks, Plus, Receipt, Repeat, Target, Timer, TrendingUp, Trophy, Wallet,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, allowedTracks, isAgent, isCrm, isFinance, isManager } from "@/lib/session";
import { fmtCompact, fmtIqd, fmtNum, num, round2 } from "@/lib/money";
import { ago, fmtDate, fmtDateTime, fmtTime } from "@/lib/format";
import { cashBalance } from "@/lib/finance";
import { STALE_HOURS } from "@/lib/jobs/stale";
import { cashTotals, lastMonths, loadConfirmedSales, monthName, monthlyCommissionRows, targetProgress } from "@/lib/reports";
import { currentPeriod } from "@/lib/sales";
import { Avatar, Badge, Card, EmptyState, LinkButton, Num, PageHeader, Stat, cx } from "@/components/ui";
import { ColumnChart } from "@/components/charts/ColumnChart";
import { StackedColumnChart } from "./reports/_charts";

const DAY = 86_400_000;
const WEEKS = 8;

export default async function AgencyHome() {
  const user = await requireAgency();
  const a = user.agencyId;
  const crm = isCrm(user.role);
  const finance = isFinance(user.role);
  const manager = isManager(user.role);
  const agent = isAgent(user.role);
  const tracks = allowedTracks(user.role);
  const mine = agent ? { agentId: user.id } : {};
  const leadScope = { agencyId: a, track: { in: tracks }, ...mine };
  const actScope = { agencyId: a, ...(agent ? { authorId: user.id } : {}) };
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthStartUtc = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1));
  const todayStart = new Date(new Date().setHours(0, 0, 0, 0));
  const todayEnd = new Date(new Date().setHours(23, 59, 59, 999));
  const openLead = { closedAt: null, stage: { isWon: false, isLost: false } };
  const months = lastMonths(6, now);

  const [
    activeLeads, newWeek, pipelineAgg, wonMonth, overdueFollowups, dueToday, slaLate, stale, bounced, followups, trendLeads, leaderboardRaw, todayViewings,
  ] = crm
    ? await Promise.all([
        prisma.lead.count({ where: { ...leadScope, ...openLead } }),
        prisma.lead.count({ where: { ...leadScope, createdAt: { gte: new Date(now.getTime() - 7 * DAY) } } }),
        prisma.lead.aggregate({ where: { ...leadScope, ...openLead }, _sum: { valueIqd: true } }),
        prisma.lead.findMany({ where: { ...leadScope, stage: { isWon: true }, OR: [{ closedAt: { gte: monthStart } }, { closedAt: null, updatedAt: { gte: monthStart } }] }, select: { valueIqd: true } }),
        prisma.activity.count({ where: { ...actScope, isDone: false, dueAt: { lt: now } } }),
        prisma.activity.count({ where: { ...actScope, isDone: false, dueAt: { gte: now, lte: todayEnd } } }),
        prisma.lead.findMany({
          where: { ...leadScope, ...openLead, respondedAt: null, slaDueAt: { lt: now } },
          orderBy: { slaDueAt: "asc" }, take: 5,
          select: { id: true, slaDueAt: true, client: { select: { name: true } }, agent: { select: { name: true } } },
        }),
        prisma.lead.findMany({
          where: { ...leadScope, ...openLead, stageEnteredAt: { lt: new Date(now.getTime() - STALE_HOURS * 3_600_000) } },
          orderBy: { stageEnteredAt: "asc" }, take: 5,
          select: { id: true, stageEnteredAt: true, client: { select: { name: true } }, stage: { select: { name: true } } },
        }),
        prisma.lead.findMany({
          where: { ...leadScope, ...openLead, reassignmentCount: { gte: 2 } },
          orderBy: { reassignmentCount: "desc" }, take: 5,
          select: { id: true, reassignmentCount: true, client: { select: { name: true } } },
        }),
        prisma.activity.findMany({
          where: { ...actScope, isDone: false, dueAt: { not: null, lte: new Date(now.getTime() + 2 * DAY) } },
          orderBy: { dueAt: "asc" }, take: 8,
          select: { id: true, body: true, dueAt: true, leadId: true, clientId: true, client: { select: { name: true } }, author: { select: { name: true } } },
        }),
        prisma.lead.findMany({ where: { ...leadScope, createdAt: { gte: new Date(now.getTime() - WEEKS * 7 * DAY) } }, select: { createdAt: true } }),
        manager
          ? prisma.lead.findMany({
              where: { agencyId: a, track: { in: tracks }, agentId: { not: null }, stage: { isWon: true }, OR: [{ closedAt: { gte: monthStart } }, { closedAt: null, updatedAt: { gte: monthStart } }] },
              select: { agentId: true, valueIqd: true, agent: { select: { name: true } } },
            })
          : [],
        prisma.viewing.findMany({
          where: { agencyId: a, ...mine, scheduledAt: { gte: todayStart, lte: todayEnd }, status: { in: ["CONFIRMED", "REQUESTED"] } },
          orderBy: { scheduledAt: "asc" },
          include: { client: true, listing: { select: { titleAr: true, districtAr: true } } },
        }),
      ])
    : [];

  const [balance, cashMonth, sales6, drafts, draftCount, openSplits, devOpen, targets] = finance
    ? await Promise.all([
        cashBalance(a),
        cashTotals(a, monthStartUtc, todayEnd),
        loadConfirmedSales(a, { saleDate: { gte: new Date(`${months[0]}-01`) } }),
        prisma.sale.findMany({
          where: { agencyId: a, status: "DRAFT" }, orderBy: { createdAt: "desc" }, take: 5,
          select: { id: true, totalPriceIqd: true, createdAt: true, customer: { select: { name: true } }, splits: { where: { role: "AGENT" }, take: 1, select: { user: { select: { name: true } } } } },
        }),
        prisma.sale.count({ where: { agencyId: a, status: "DRAFT" } }),
        prisma.commissionSplit.findMany({ where: { agencyId: a, paidAt: null, sale: { status: "CONFIRMED" } }, select: { amountIqd: true, payments: { select: { amountIqd: true } } } }),
        prisma.sale.findMany({ where: { agencyId: a, status: "CONFIRMED", devCommissionStatus: { not: "RECEIVED" } }, select: { commissionIqd: true, adminFeeIqd: true, receipts: { select: { amountIqd: true } } } }),
        targetProgress(a, currentPeriod()),
      ])
    : [];

  // ── derived ───────────────────────────────────────────────────────────────
  const monthRows = sales6 ? monthlyCommissionRows(sales6, months) : [];
  const thisMonth = monthRows.at(-1);
  const owed = (openSplits ?? []).map((s) => num(s.amountIqd) - s.payments.reduce((t, p) => t + num(p.amountIqd), 0)).filter((r) => r > 0.01);
  const owedTotal = round2(owed.reduce((t, x) => t + x, 0));
  const devOwed = (devOpen ?? []).map((s) => num(s.commissionIqd) - num(s.adminFeeIqd) - s.receipts.reduce((t, r) => t + num(r.amountIqd), 0)).filter((r) => r > 0.01);
  const devOwedTotal = round2(devOwed.reduce((t, x) => t + x, 0));

  const trend = Array.from({ length: WEEKS }, (_, i) => {
    const from = new Date(now.getTime() - (WEEKS - i) * 7 * DAY);
    return { label: new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { day: "numeric", month: "short" }).format(from), hint: `أسبوع ${fmtDate(from)}`, value: 0 };
  });
  for (const l of trendLeads ?? []) {
    const w = Math.floor((now.getTime() - l.createdAt.getTime()) / (7 * DAY));
    if (w >= 0 && w < WEEKS) trend[WEEKS - 1 - w].value++;
  }
  const board = new Map<string, { name: string; won: number; value: number }>();
  for (const l of leaderboardRaw ?? []) {
    const r = board.get(l.agentId!) ?? { name: l.agent?.name ?? "-", won: 0, value: 0 };
    r.won++;
    r.value += num(l.valueIqd);
    board.set(l.agentId!, r);
  }
  const leaderboard = [...board.values()].sort((x, y) => y.value - x.value || y.won - x.won).slice(0, 6);

  const attention: { key: string; icon: typeof Inbox; tone: "flag" | "warn" | "petrol"; title: string; meta: string; href: string }[] = [
    ...(slaLate ?? []).map((l) => ({ key: `sla${l.id}`, icon: Timer, tone: "flag" as const, title: l.client.name, meta: `تجاوز مهلة الرد ${ago(l.slaDueAt!)} · ${l.agent?.name ?? "غير مُسند"}`, href: `/app/leads/${l.id}` })),
    ...(bounced ?? []).map((l) => ({ key: `b${l.id}`, icon: Repeat, tone: "flag" as const, title: l.client.name, meta: `تنقّل بين ${l.reassignmentCount} وكلاء دون رد`, href: `/app/leads/${l.id}` })),
    ...(stale ?? []).map((l) => ({ key: `s${l.id}`, icon: Hourglass, tone: "warn" as const, title: l.client.name, meta: `متوقف في «${l.stage.name}» ${ago(l.stageEnteredAt)}`, href: `/app/leads/${l.id}` })),
    ...(draftCount ? [{ key: "drafts", icon: FilePen, tone: "petrol" as const, title: `${draftCount} بيع مسودّة`, meta: "بانتظار إكمال البيانات والتأكيد", href: "/app/sales" }] : []),
    ...(owed.length ? [{ key: "owed", icon: Banknote, tone: "warn" as const, title: `عمولات مستحقة ${fmtCompact(owedTotal)}`, meta: `${owed.length} حصة غير مسدّدة`, href: "/app/reports/outstanding" }] : []),
    ...(devOwed.length ? [{ key: "dev", icon: Landmark, tone: "petrol" as const, title: `عمولة مطوّرين قيد التحصيل ${fmtCompact(devOwedTotal)}`, meta: `${devOwed.length} بيع`, href: "/app/sales" }] : []),
  ];
  const hour = now.getHours();

  return (
    <>
      <PageHeader
        title={`${hour < 12 ? "صباح الخير" : "مساء الخير"}، ${user.name.split(" ")[0]}`}
        description={`هذا ملخص ${agent ? "عملك" : user.agency.nameAr} اليوم.`}
        actions={
          <>
            {crm && <LinkButton href="/app/followups" variant="secondary"><ListChecks className="size-4" /> المتابعات</LinkButton>}
            {finance && <LinkButton href="/app/cash/expenses" variant="secondary"><Receipt className="size-4" /> تسجيل مصروف</LinkButton>}
            {finance && <LinkButton href="/app/sales/new" variant={crm ? "secondary" : "primary"}><Plus className="size-4" /> بيع جديد</LinkButton>}
            {crm && <LinkButton href="/app/leads?new=1"><Plus className="size-4" /> طلب جديد</LinkButton>}
          </>
        }
      />

      {finance && thisMonth && (
        <div className="mb-3 grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Stat label="رصيد الصندوق" icon={Wallet} value={fmtCompact(balance)} hint={<>هذا الشهر: داخل <Num>{fmtCompact(cashMonth!.inIqd)}</Num> · خارج <Num>{fmtCompact(cashMonth!.outIqd)}</Num></>} />
          <Stat label="مبيعات الشهر" icon={Landmark} value={fmtCompact(thisMonth.totalPriceIqd)} hint={<><Num>{thisMonth.salesCount}</Num> بيع مؤكد</>} />
          <Stat label="صافي العمولة هذا الشهر" icon={HandCoins} value={fmtCompact(thisMonth.netCommissionIqd)} hint={<>حصة الشركة <Num className={thisMonth.companyRemainingIqd < 0 ? "text-flag" : undefined}>{fmtCompact(thisMonth.companyRemainingIqd)}</Num></>} />
          <Stat label="عمولات مستحقة للأشخاص" icon={Banknote} value={<span className={owedTotal > 0 ? "text-flag" : undefined}>{fmtCompact(owedTotal)}</span>} hint={<><Num>{owed.length}</Num> حصة غير مسدّدة</>} />
        </div>
      )}
      {crm && (
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Stat label="طلبات نشطة" icon={Inbox} value={<Num>{activeLeads}</Num>} hint={<>+<Num>{newWeek}</Num> هذا الأسبوع</>} />
          <Stat label="قيمة الصفقات المفتوحة" icon={TrendingUp} value={fmtCompact(pipelineAgg?._sum.valueIqd)} hint="مجموع قيمة الصفقة" />
          <Stat label="رابحة هذا الشهر" icon={Trophy} value={<Num>{wonMonth?.length ?? 0}</Num>} hint={<>بقيمة <Num>{fmtCompact((wonMonth ?? []).reduce((t, l) => t + num(l.valueIqd), 0))}</Num></>} />
          <Stat
            label="متابعات متأخرة"
            icon={AlarmClock}
            value={<Num className={overdueFollowups ? "text-flag" : undefined}>{overdueFollowups}</Num>}
            hint={<><Num>{dueToday}</Num> مستحقة اليوم</>}
          />
        </div>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card title="يحتاج انتباهك" bodyClassName="p-0">
          {attention.length === 0 ? (
            <EmptyState icon={ClipboardList} title="لا شيء عاجل" description="لا طلبات متأخرة أو متوقفة، ولا مبالغ معلّقة تحتاج متابعة." />
          ) : (
            <ul className="divide-y divide-line">
              {attention.slice(0, 10).map((x) => (
                <li key={x.key}>
                  <Link href={x.href} className="flex items-center gap-3 px-5 py-3 hover:bg-paper/70">
                    <span className={cx("grid size-8 shrink-0 place-items-center rounded-full", x.tone === "flag" ? "bg-flag/10 text-flag" : x.tone === "warn" ? "bg-flag/[0.06] text-flag/80" : "bg-petrol/10 text-petrol")}>
                      <x.icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-ink">{x.title}</span>
                      <span className="block truncate text-caption text-slate">{x.meta}</span>
                    </span>
                    <ArrowLeft className="size-4 text-slate" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {crm ? (
          <Card title="المتابعات القادمة" actions={<Link href="/app/followups" className="text-caption text-petrol hover:underline">كل المتابعات</Link>} bodyClassName="p-0">
            {!followups?.length ? (
              <EmptyState icon={AlarmClock} title="لا متابعات خلال يومين" description="جدول متابعة من صفحة أي طلب لتظهر هنا." />
            ) : (
              <ul className="divide-y divide-line">
                {followups.map((f) => {
                  const late = f.dueAt! < now;
                  return (
                    <li key={f.id}>
                      <Link href={f.leadId ? `/app/leads/${f.leadId}` : f.clientId ? `/app/clients/${f.clientId}` : "/app/followups"} className="flex items-center gap-3 px-5 py-3 hover:bg-paper/70">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-ink">{f.client?.name ?? f.body}</span>
                          <span className="block truncate text-caption text-slate">{f.body}{!agent && f.author && <> · {f.author.name}</>}</span>
                        </span>
                        <Badge tone={late ? "flag" : "neutral"}><bdi>{fmtDateTime(f.dueAt)}</bdi></Badge>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        ) : (
          <DraftsCard drafts={drafts ?? []} />
        )}
      </div>

      {finance && (
        <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
          <Card title="توزيع العمولة: آخر 6 أشهر" actions={<Link href="/app/reports/monthly" className="text-caption text-petrol hover:underline">التقرير الشهري</Link>}>
            {monthRows.every((m) => m.salesCount === 0) ? (
              <EmptyState icon={HandCoins} title="لا مبيعات مؤكدة في آخر 6 أشهر" />
            ) : (
              <StackedColumnChart data={monthRows.map((m) => ({ ...m, label: monthName(m.ym), hint: monthName(m.ym, true) }))} height={240} label="توزيع العمولة آخر 6 أشهر" />
            )}
          </Card>
          <Card title={`الأهداف · ${monthName(currentPeriod(), true)}`} actions={<Link href="/app/targets" className="text-caption text-petrol hover:underline">الأهداف</Link>}>
            {!targets?.rows.length ? (
              <EmptyState icon={Target} title="لا أهداف لهذا الشهر" action={<LinkButton href="/app/targets" variant="secondary">تحديد الأهداف</LinkButton>} />
            ) : (
              <ul className="space-y-3">
                {targets.rows.slice(0, 6).map((t) => (
                  <li key={t.userId} className="grid grid-cols-[7rem_1fr_3.5rem] items-center gap-3 text-caption">
                    <Link href={`/app/people/${t.userId}`} className="truncate text-ink hover:text-petrol">{t.name}</Link>
                    <div className="h-2.5 overflow-hidden rounded-full bg-paper">
                      <div className={cx("h-full rounded-full", t.achievedCount >= t.targetCount ? "bg-gain" : "bg-petrol")} style={{ width: `${Math.min(100, (t.achievedCount / Math.max(1, t.targetCount)) * 100)}%` }} />
                    </div>
                    <Num className="text-end text-ink">{`${t.achievedCount}/${t.targetCount}`}</Num>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {crm && (
        <div className={cx("mt-6 grid gap-6", manager ? "xl:grid-cols-3" : "xl:grid-cols-2")}>
          <Card title="الطلبات الجديدة أسبوعياً" actions={<span className="text-caption text-slate">آخر 8 أسابيع</span>}>
            <ColumnChart data={trend} kind="count" seriesLabel="طلب" height={200} />
          </Card>
          {manager && (
            <Card title="الأفضل هذا الشهر" actions={<Link href="/app/reports/team" className="text-caption text-petrol hover:underline">أداء الفريق</Link>} bodyClassName="p-0">
              {leaderboard.length === 0 ? (
                <EmptyState icon={Trophy} title="لا صفقات رابحة هذا الشهر بعد" />
              ) : (
                <ol className="divide-y divide-line">
                  {leaderboard.map((r, i) => (
                    <li key={r.name + i} className="flex items-center gap-3 px-5 py-3">
                      <Num className="w-4 text-caption text-slate">{i + 1}</Num>
                      <Avatar name={r.name} size="sm" />
                      <span className="min-w-0 flex-1 truncate font-medium text-ink">{r.name}</span>
                      <span className="text-end text-caption"><Num className="font-medium text-ink">{fmtCompact(r.value)}</Num><span className="block text-micro text-slate"><Num>{r.won}</Num> صفقة</span></span>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          )}
          <Card title="معاينات اليوم" actions={<Link href="/app/viewings" className="text-caption text-petrol hover:underline">الجدول</Link>} bodyClassName="p-0">
            {!todayViewings?.length ? (
              <EmptyState icon={CalendarClock} title="لا معاينات اليوم" description="المعاينات المؤكدة لهذا اليوم ستظهر هنا." />
            ) : (
              <ul className="divide-y divide-line">
                {todayViewings.map((v) => (
                  <li key={v.id} className="flex items-center gap-4 px-5 py-3">
                    <Num className="w-16 shrink-0 text-center font-display font-semibold text-ink">{fmtTime(v.scheduledAt)}</Num>
                    <div className="min-w-0 flex-1 border-s border-line ps-4">
                      <p className="truncate font-medium text-ink">{v.client.name}</p>
                      <p className="truncate text-caption text-slate">{v.listing.titleAr} · {v.listing.districtAr}</p>
                    </div>
                    {v.status === "REQUESTED" && <Badge tone="warn">بانتظار التأكيد</Badge>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {finance && crm && (
        <div className="mt-6">
          <DraftsCard drafts={drafts ?? []} />
        </div>
      )}
    </>
  );
}

function DraftsCard({ drafts }: { drafts: { id: string; totalPriceIqd: unknown; createdAt: Date; customer: { name: string }; splits: { user: { name: string } | null }[] }[] }) {
  return (
    <Card title="مبيعات مسودّة" actions={<span className="flex items-center gap-1 text-caption text-slate"><AlertTriangle className="size-3.5" /> لا تدخل في أي رقم مالي حتى تأكيدها</span>} bodyClassName="p-0">
      {drafts.length === 0 ? (
        <EmptyState icon={FilePen} title="لا مسودّات" description="تُنشأ المسودة تلقائياً عند ربح طلب، ليكملها المحاسب." />
      ) : (
        <ul className="divide-y divide-line">
          {drafts.map((d) => (
            <li key={d.id} className="flex items-center gap-3 px-5 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-ink">{d.customer.name}</span>
                <span className="block truncate text-caption text-slate">{d.splits[0]?.user?.name ?? "بدون وكيل"} · {ago(d.createdAt)}</span>
              </span>
              <Num className="text-caption text-ink">{num(d.totalPriceIqd) ? fmtIqd(d.totalPriceIqd) : fmtNum(0)}</Num>
              <LinkButton href={`/app/sales/${d.id}/edit`} size="sm">إكمال</LinkButton>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
