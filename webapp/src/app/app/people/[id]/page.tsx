import Link from "next/link";
import { notFound } from "next/navigation";
import { Activity as ActivityIcon, Banknote, CircleCheck, HandCoins, Inbox, KeyRound, Percent, Receipt, Target, Trophy, Wallet, Waypoints } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, FINANCE, isManager } from "@/lib/session";
import { fmtCompact, fmtNum } from "@/lib/money";
import { ago, fmtDate, fmtPhone } from "@/lib/format";
import { employmentLabel, payMethodLabel, roleLabel, splitRoleLabel, stageTone, trackLabel } from "@/lib/labels";
import { currentPeriod } from "@/lib/sales";
import { loadPersonCrm, loadPersonFinance, monthName, parseRange, rangeLabel, rangeQuery, targetProgress } from "@/lib/reports";
import { Avatar, Badge, Card, EmptyState, Num, PageHeader, Stat, Table, Tabs, Td, Th, cx } from "@/components/ui";
import { ConfirmButton } from "@/components/client";
import { ColumnChart } from "@/components/charts/ColumnChart";
import { ExportLinks, RangeForm } from "../../reports/_ui";
import { PersonDialog } from "../PersonDialog";
import { removeFromAgency, toggleActive } from "../actions";

const RECIPIENTS = ["PARTNER", "REFERRAL", "EXTERNAL"];

export default async function PersonProfilePage({ params, searchParams }: PageProps<"/app/people/[id]">) {
  const user = await requireAgency(FINANCE);
  const { id } = await params;
  const sp = await searchParams;
  const person = await prisma.user.findFirst({ where: { id, agencyId: user.agencyId } });
  if (!person) notFound();

  const range = parseRange(sp);
  const manager = isManager(user.role);
  const tab = manager && sp.tab === "crm" ? "crm" : "finance";
  const period = currentPeriod();
  const [fin, crm, target] = await Promise.all([
    loadPersonFinance(user.agencyId, id, range),
    tab === "crm" ? loadPersonCrm(user.agencyId, id, range) : null,
    targetProgress(user.agencyId, period, id),
  ]);
  const t = target.rows[0];
  const achievedNow = target.achieved.get(id)?.size ?? 0;
  const self = person.id === user.id;
  const canEdit = manager ? person.role !== "AGENCY_OWNER" || user.role === "AGENCY_OWNER" : RECIPIENTS.includes(person.role);
  const canManage = manager && !self && person.role !== "AGENCY_OWNER";
  const rq = rangeQuery(range);
  const tabHref = (k: string) => `/app/people/${id}?${new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(rq)), ...(k === "crm" ? { tab: "crm" } : {}) })}`;

  return (
    <>
      <PageHeader
        title={person.name}
        back={{ href: "/app/people", label: "الأشخاص" }}
        description={<>{roleLabel[person.role]} · {employmentLabel[person.employmentType]}{!person.isActive && " · موقوف"}</>}
        actions={
          <>
            <ExportLinks href={`/app/people/${id}/export?${rq}`} formats={["xlsx", "pdf"]} />
            {canEdit && (
              <PersonDialog
                actorRole={user.role}
                self={self}
                person={{ id: person.id, name: person.name, role: person.role, employmentType: person.employmentType, phone: person.phone ? fmtPhone(person.phone).replace(/\s/g, "") : "", isActive: person.isActive }}
              />
            )}
            {canManage && (
              <ConfirmButton action={toggleActive} fields={{ id }} variant="secondary" size="md" confirm={person.isActive ? `إيقاف ${person.name}؟ لن يتمكن من الدخول، ويبقى سجله.` : `إعادة تفعيل ${person.name}؟`}>
                {person.isActive ? "إيقاف" : "تفعيل"}
              </ConfirmButton>
            )}
            {canManage && (
              <ConfirmButton action={removeFromAgency} fields={{ id }} size="md" confirm={`إزالة ${person.name} من الشركة؟ يُفصل حسابه عن الشركة، وتعود طلباته المفتوحة غير مُسندة. تبقى مبيعاته وعمولاته في السجلات.`}>
                إزالة من الشركة
              </ConfirmButton>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <Card>
          <div className="flex items-center gap-4">
            <Avatar name={person.name} size="lg" />
            <div className="min-w-0">
              <p className="font-display text-title font-semibold text-ink">{person.name}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-2 text-caption text-slate">
                <Badge tone="petrol">{roleLabel[person.role]}</Badge>
                {person.isActive ? <Badge tone="gain">فعّال</Badge> : <Badge>موقوف</Badge>}
              </p>
            </div>
          </div>
          <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-caption">
            <dt className="text-slate">الهاتف</dt><dd><Num className="text-ink">{fmtPhone(person.phone)}</Num></dd>
            <dt className="text-slate">الدخول</dt>
            <dd className="text-ink">{person.canLogin ? <span className="inline-flex items-center gap-1"><KeyRound className="size-3.5 text-petrol" /> برقم الهاتف · {person.lastLoginAt ? `آخر دخول ${ago(person.lastLoginAt)}` : "لم يدخل بعد"}</span> : "دون دخول (مستفيد فقط)"}</dd>
            <dt className="text-slate">التوظيف</dt><dd className="text-ink">{employmentLabel[person.employmentType]}</dd>
            <dt className="text-slate">أُضيف</dt><dd><bdi className="text-ink">{fmtDate(person.createdAt)}</bdi></dd>
          </dl>
        </Card>

        <Card title={`هدف ${monthName(period, true)}`} actions={<Target className="size-4 text-slate" />}>
          {t ? (
            <>
              <p className="font-display text-displayS font-semibold text-ink"><Num>{t.achievedCount}</Num> <span className="text-body font-normal text-slate">من <Num>{t.targetCount}</Num> صفقة</span></p>
              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-paper" role="progressbar" aria-valuenow={t.achievedCount} aria-valuemax={t.targetCount}>
                <div className={cx("h-full rounded-full", t.achievedCount >= t.targetCount ? "bg-gain" : "bg-petrol")} style={{ width: `${Math.min(100, (t.achievedCount / Math.max(1, t.targetCount)) * 100)}%` }} />
              </div>
              <p className="mt-2 text-caption text-slate">{t.achievedCount >= t.targetCount ? "حقق الهدف هذا الشهر" : <>بقي <Num>{t.targetCount - t.achievedCount}</Num> صفقة</>}</p>
            </>
          ) : (
            <p className="text-caption text-slate">لا هدف محدد لهذا الشهر. حقق <Num className="font-medium text-ink">{achievedNow}</Num> صفقة مؤكدة. <Link href="/app/targets" className="text-petrol hover:underline">تحديد الأهداف</Link></p>
          )}
        </Card>
      </div>

      <div className="mt-6">
        <RangeForm action={`/app/people/${id}`} range={range} keep={{ tab: tab === "crm" ? "crm" : undefined }} />
        {manager && (
          <Tabs
            active={tab}
            items={[
              { key: "finance", label: "العمولات", href: tabHref("finance") },
              { key: "crm", label: "إدارة العملاء", href: tabHref("crm") },
            ]}
          />
        )}
      </div>

      {tab === "finance" ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="إجمالي العمولة" icon={HandCoins} value={fmtCompact(fin.stats.totalIqd)} hint={rangeLabel(range)} />
            <Stat label="مدفوع" icon={Wallet} value={fmtCompact(fin.stats.paidIqd)} hint={<><Num>{fin.stats.paidCount}</Num> حصة مسدّدة</>} />
            <Stat label="متبقٍ" icon={Banknote} value={<span className={cx(fin.stats.remainingIqd > 0 && "text-flag")}>{fmtCompact(fin.stats.remainingIqd)}</span>} hint={<><Num>{fin.stats.unpaidCount}</Num> حصة</>} />
            <Stat label="عدد المبيعات" icon={Receipt} value={<Num>{fin.stats.totalSales}</Num>} />
          </div>

          <Card className="mt-6" title="الأهداف: آخر 6 أشهر" actions={<span className="text-caption text-slate">المحقق / الهدف · صفقات مؤكدة بحصة وكيل</span>}>
            <ColumnChart
              data={fin.targetHistory.map((h) => ({ label: monthName(h.period), hint: `${monthName(h.period, true)} · الهدف ${h.targetCount ?? "غير محدد"}`, value: h.achievedCount }))}
              kind="count"
              seriesLabel="صفقة محققة"
              height={180}
            />
            <ul className="mt-3 grid grid-cols-3 gap-2 text-center text-micro text-slate sm:grid-cols-6">
              {fin.targetHistory.map((h) => (
                <li key={h.period}>{monthName(h.period)} <Num className="text-ink">{`${h.achievedCount} / ${h.targetCount ?? "-"}`}</Num></li>
              ))}
            </ul>
          </Card>

          <h2 className="mb-3 mt-8 text-body font-semibold text-ink">حصص العمولة</h2>
          {fin.items.length === 0 ? (
            <Card><EmptyState icon={HandCoins} title="لا حصص عمولة في هذه الفترة" description="تظهر هنا حصص هذا الشخص من المبيعات المؤكدة." /></Card>
          ) : (
            <Table className="[&_table]:min-w-[1000px]">
              <thead>
                <tr><Th>المرجع</Th><Th>التاريخ</Th><Th>الزبون</Th><Th>المشروع</Th><Th>الدور</Th><Th className="text-end">النسبة</Th><Th className="text-end">الحصة</Th><Th className="text-end">مدفوع</Th><Th className="text-end">متبقٍ</Th><Th>الحالة</Th></tr>
              </thead>
              <tbody>
                {fin.items.map((s) => (
                  <tr key={s.splitId}>
                    <Td><Link href={`/app/sales/${s.saleId}`} className="text-petrol hover:underline"><Num>{s.refNo ?? "-"}</Num></Link></Td>
                    <Td><Num className="text-slate">{s.saleDate ?? "-"}</Num></Td>
                    <Td className="text-ink">{s.customerName}</Td>
                    <Td className="text-slate">{s.projectName ?? "-"}</Td>
                    <Td className="text-slate">{splitRoleLabel[s.role]}</Td>
                    <Td className="text-end"><Num>{`${s.percentage}%`}</Num></Td>
                    <Td className="text-end"><Num className="font-medium text-ink">{fmtNum(s.amountIqd)}</Num></Td>
                    <Td className="text-end"><Num className="text-slate">{fmtNum(s.paidIqd)}</Num></Td>
                    <Td className="text-end"><Num className={s.remainingIqd > 0 ? "font-medium text-flag" : "text-slate"}>{fmtNum(s.remainingIqd)}</Num></Td>
                    <Td>{s.fullyPaid ? <Badge tone="gain"><CircleCheck className="size-3.5" /> مدفوع</Badge> : s.paidIqd > 0 ? <Badge tone="petrol">جزئي</Badge> : <Badge tone="warn">غير مدفوع</Badge>}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}

          <h2 className="mb-3 mt-8 text-body font-semibold text-ink">الدفعات المستلمة</h2>
          {fin.payments.length === 0 ? (
            <Card><EmptyState icon={Wallet} title="لا دفعات في هذه الفترة" /></Card>
          ) : (
            <Table>
              <thead><tr><Th>التاريخ</Th><Th>المرجع</Th><Th>الطريقة</Th><Th className="text-end">المبلغ</Th><Th>ملاحظات</Th></tr></thead>
              <tbody>
                {fin.payments.map((p) => (
                  <tr key={p.id}>
                    <Td><Num className="text-slate">{p.paidOn ?? "-"}</Num></Td>
                    <Td><Link href={`/app/sales/${p.saleId}`} className="text-petrol hover:underline"><Num>{p.refNo ?? "-"}</Num></Link></Td>
                    <Td className="text-slate">{payMethodLabel[p.method as keyof typeof payMethodLabel] ?? p.method}</Td>
                    <Td className="text-end"><Num className="font-medium text-ink">{fmtNum(p.amountIqd)}</Num></Td>
                    <Td className="max-w-xs truncate text-caption text-slate">{p.notes ?? "-"}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </>
      ) : (
        crm && (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
              <Stat label="الطلبات" icon={Inbox} value={<Num>{crm.leads}</Num>} hint="المُنشأة في الفترة" />
              <Stat label="نسبة التحويل" icon={Percent} value={crm.conversion == null ? <span className="text-slate">-</span> : <Num>{`${crm.conversion}%`}</Num>} hint={<><Num>{crm.won}</Num> من <Num>{crm.won + crm.lost}</Num> مغلقة</>} />
              <Stat label="رابحة" icon={Trophy} value={<Num>{crm.won}</Num>} hint={<>بقيمة <Num>{fmtCompact(crm.wonValue)}</Num></>} />
              <Stat label="قيمة المفتوحة" icon={HandCoins} value={fmtCompact(crm.pipelineValue)} hint={<><Num>{crm.open}</Num> مفتوح</>} />
              <Stat label="النشاطات" icon={ActivityIcon} value={<Num>{crm.activities}</Num>} />
              <Stat label="فاتته المهلة" icon={Waypoints} value={<Num className={crm.bounces ? "text-flag" : undefined}>{crm.bounces}</Num>} hint="سُحبت منه تلقائياً" />
            </div>
            <p className="mt-2 text-micro text-slate">التحويل = الرابحة ÷ (الرابحة + الخاسرة) المغلقة في الفترة. قيمة المفتوحة = مجموع قيمة الصفقة على طلباته المفتوحة.</p>
            <Card className="mt-6" title="آخر الطلبات" actions={<Link href={`/app/reports/team/${id}`} className="text-caption text-petrol hover:underline">خط المبيعات الكامل</Link>} bodyClassName="p-0">
              {crm.recent.length === 0 ? (
                <EmptyState icon={Inbox} title="لا طلبات مُسندة" />
              ) : (
                <ul className="divide-y divide-line">
                  {crm.recent.map((l) => (
                    <li key={l.id}>
                      <Link href={`/app/leads/${l.id}`} className="flex items-center gap-3 px-6 py-3 hover:bg-paper/70">
                        <Avatar name={l.client.name} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-ink">{l.client.name}</span>
                          <span className="text-micro text-slate">{trackLabel[l.track]} · {ago(l.updatedAt)}</span>
                        </span>
                        {l.valueIqd != null && <Num className="text-caption text-ink">{fmtCompact(l.valueIqd)}</Num>}
                        <span className={cx("rounded-full px-2 py-0.5 text-caption", stageTone[l.stage.color]?.chip ?? "bg-slate/10 text-slate")}>{l.stage.name}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </>
        )
      )}
    </>
  );
}
