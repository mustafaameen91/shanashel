import Link from "next/link";
import { ChevronLeft, ChevronRight, Target, Trophy } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, FINANCE } from "@/lib/session";
import { fmtCompact, fmtNum, num, round2 } from "@/lib/money";
import { currentPeriod, monthRange, validPeriod } from "@/lib/sales";
import { Avatar, Badge, EmptyState, LinkButton, Num, PageHeader, Stat, Table, Td, Th, btn, cx, inputClass } from "@/components/ui";
import { roleLabel } from "@/lib/labels";
import { ConfirmButton } from "@/components/client";
import { TargetInput } from "./TargetInput";
import { CopyTargets } from "./CopyTargets";
import { clearTarget } from "./actions";

const monthLabel = (p: string) => new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { month: "long", year: "numeric", timeZone: "UTC" }).format(monthRange(p).start);
const shift = (p: string, by: number) => {
  const d = monthRange(p).start;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + by, 1)).toISOString().slice(0, 7);
};

export default async function TargetsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const user = await requireAgency(FINANCE);
  const a = user.agencyId;
  const period = validPeriod((await searchParams).month) ?? currentPeriod();
  const { start, end } = monthRange(period);

  const [targets, splits] = await Promise.all([
    prisma.monthlyTarget.findMany({ where: { agencyId: a, period } }),
    prisma.commissionSplit.findMany({
      where: { agencyId: a, role: "AGENT", userId: { not: null }, sale: { status: "CONFIRMED", saleDate: { gte: start, lt: end } } },
      select: { userId: true, saleId: true, amountIqd: true },
    }),
  ]);
  // Active sales/rental agents, plus anyone (inactive, other role) who has a target or an achieved sale this month.
  const agents = await prisma.user.findMany({
    where: {
      agencyId: a,
      OR: [
        { role: { in: ["AGENT", "RENTAL_AGENT"] }, isActive: true },
        { id: { in: [...targets.map((t) => t.userId), ...splits.map((s) => s.userId!)] } },
      ],
    },
    orderBy: { name: "asc" },
    select: { id: true, name: true, role: true, isActive: true },
  });

  const rows = agents
    .map((ag) => {
      const mine = splits.filter((s) => s.userId === ag.id);
      const target = targets.find((t) => t.userId === ag.id)?.targetCount ?? null;
      const achieved = new Set(mine.map((s) => s.saleId)).size;
      return { ...ag, target, achieved, earned: round2(mine.reduce((t, s) => t + num(s.amountIqd), 0)) };
    })
    .sort((x, y) => y.achieved - x.achieved || y.earned - x.earned);
  const teamTarget = rows.reduce((t, r) => t + (r.target ?? 0), 0);
  const teamAchieved = new Set(splits.map((s) => s.saleId)).size;
  const met = rows.filter((r) => r.target && r.achieved >= r.target).length;
  const teamEarned = round2(rows.reduce((t, r) => t + r.earned, 0));

  return (
    <>
      <PageHeader
        title="الأهداف الشهرية"
        description="هدف كل وكيل من الصفقات المؤكدة، وما حققه، وما استحقه من عمولة خلال الشهر. يظهر أيضاً كل من حقق بيعاً في الشهر ولو كان غير نشط."
        actions={
          <>
          <CopyTargets period={period} />
          <form action="/app/targets" className="flex items-center gap-1.5">
            <Link href={`/app/targets?month=${shift(period, -1)}`} className={btn("ghost", "sm")} aria-label="الشهر السابق"><ChevronRight className="size-4" /></Link>
            <input type="month" name="month" defaultValue={period} className={cx(inputClass, "num !w-40 py-1.5")} dir="ltr" aria-label="الشهر" />
            <button className={btn("secondary", "sm")}>عرض</button>
            <Link href={`/app/targets?month=${shift(period, 1)}`} className={btn("ghost", "sm")} aria-label="الشهر التالي"><ChevronLeft className="size-4" /></Link>
          </form>
          </>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Stat label={`صفقات الفريق · ${monthLabel(period)}`} value={<><Num>{teamAchieved}</Num> <span className="text-body font-normal text-slate">من <Num>{teamTarget}</Num></span></>} hint="صفقات مؤكدة فيها حصة وكيل" icon={Target} />
        <Stat label="حققوا الهدف" value={<><Num>{met}</Num> <span className="text-body font-normal text-slate">من <Num>{rows.length}</Num> وكلاء</span></>} icon={Trophy} />
        <Stat label="عمولات الوكلاء للشهر" value={fmtCompact(teamEarned)} hint="مجموع حصصهم من الصفقات المؤكدة" />
      </div>

      {rows.length === 0 ? (
        <div className="rounded-m border border-line bg-surface">
          <EmptyState icon={Target} title="لا وكلاء نشطون" description="أضف وكلاء المبيعات إلى الفريق لتحديد أهدافهم الشهرية." action={<LinkButton href="/app/people" variant="secondary">إدارة الفريق</LinkButton>} />
        </div>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>الوكيل</Th>
              <Th>الهدف (صفقات)</Th>
              <Th className="!text-end">المحقق</Th>
              <Th className="w-[30%]">التقدم</Th>
              <Th className="!text-end">العمولة المستحقة</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const done = r.target != null && r.target > 0 && r.achieved >= r.target;
              const pct = r.target ? Math.min(100, (r.achieved / r.target) * 100) : 0;
              return (
                <tr key={r.id}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <Avatar name={r.name} size="sm" />
                      <span className="font-medium text-ink">{r.name}</span>
                      {r.role !== "AGENT" && <Badge>{roleLabel[r.role]}</Badge>}
                      {!r.isActive && <Badge tone="flag">غير نشط</Badge>}
                    </div>
                  </Td>
                  <Td>
                    <div className="flex items-center gap-1">
                      <TargetInput userId={r.id} period={period} value={r.target} name={r.name} />
                      {r.target != null && (
                        <ConfirmButton action={clearTarget} fields={{ userId: r.id, period }} variant="ghost" confirm={`مسح هدف ${r.name} لهذا الشهر؟`}>
                          مسح
                        </ConfirmButton>
                      )}
                    </div>
                  </Td>
                  <Td className="text-end"><Num className="font-display text-title font-semibold text-ink">{r.achieved}</Num></Td>
                  <Td>
                    {r.target ? (
                      <div className="flex items-center gap-3">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-paper ring-1 ring-inset ring-line">
                          <div className={cx("h-full rounded-full transition-[width]", done ? "bg-gain" : "bg-petrol")} style={{ width: `${pct}%` }} />
                        </div>
                        <Num className={cx("w-12 text-end text-caption font-medium", done ? "text-gain" : "text-slate")}>{Math.round((r.achieved / r.target) * 100)}%</Num>
                      </div>
                    ) : (
                      <span className="text-caption text-slate">حدّد هدفاً لعرض التقدم</span>
                    )}
                  </Td>
                  <Td className="text-end"><Num className="font-medium text-ink">{fmtNum(r.earned)}</Num> <span className="text-caption text-slate">د.ع</span></Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </>
  );
}
