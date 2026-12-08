import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft, Building, FileCheck2, Inbox, LifeBuoy, MapPinCheck, Store, UserRound } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { ago } from "@/lib/format";
import { agencyStatusLabel, purposeLabel, reviewStateLabel } from "@/lib/labels";
import { Badge, Card, EmptyState, Num, PageHeader, Stat, Table, Td, Th, cx } from "@/components/ui";
import { kindLabel } from "./tickets/kinds";

export default async function AdminHome() {
  const admin = await requireAdmin();
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const stale = new Date(new Date().getTime() - 2 * 864e5); // waiting > 2 days gets a warning tint

  const [
    activeAgencies, agenciesReview, published, listingsPending, verificationsPending, openTickets, seekers, leadsMonth,
    qAgencies, qListings, qVerifications, qTickets, leadGroups, listingGroups, agencyByStatus, listingByReview,
  ] = await Promise.all([
    prisma.agency.count({ where: { status: "ACCEPTED" } }),
    prisma.agency.count({ where: { status: "UNDER_REVIEW" } }),
    prisma.listing.count({ where: { reviewState: "APPROVED" } }),
    prisma.listing.count({ where: { reviewState: "PENDING" } }),
    prisma.verification.count({ where: { status: "PENDING" } }),
    prisma.supportTicket.count({ where: { status: "OPEN" } }),
    prisma.user.count({ where: { role: "SEEKER" } }),
    prisma.lead.count({ where: { createdAt: { gte: monthStart } } }),
    prisma.agency.findMany({ where: { status: "UNDER_REVIEW" }, orderBy: { createdAt: "asc" }, take: 5 }),
    prisma.listing.findMany({ where: { reviewState: "PENDING" }, orderBy: { createdAt: "asc" }, take: 5, include: { agency: { select: { nameAr: true } } } }),
    prisma.verification.findMany({ where: { status: "PENDING" }, orderBy: { capturedAt: "asc" }, take: 5, include: { listing: { select: { titleAr: true } }, agent: { select: { name: true } } } }),
    prisma.supportTicket.findMany({ where: { status: "OPEN" }, orderBy: { createdAt: "asc" }, take: 5 }),
    prisma.lead.groupBy({ by: ["agencyId"], where: { createdAt: { gte: monthStart } }, _count: true, _avg: { responseTimeSeconds: true } }),
    prisma.listing.groupBy({ by: ["agencyId"], _count: true }),
    prisma.agency.groupBy({ by: ["status"], _count: true }),
    prisma.listing.groupBy({ by: ["reviewState"], _count: true }),
  ]);

  const top = [...leadGroups].sort((a, b) => b._count - a._count).slice(0, 5);
  const topAgencies = await prisma.agency.findMany({ where: { id: { in: top.map((t) => t.agencyId) } }, select: { id: true, nameAr: true } });
  const hour = new Date().getHours();
  const queueEmpty = qAgencies.length + qListings.length + qVerifications.length + qTickets.length === 0;

  return (
    <>
      <PageHeader
        title={`${hour < 12 ? "صباح الخير" : "مساء الخير"}، ${admin.name.split(" ")[0]}`}
        description="حالة المنصة وما ينتظر قرارك اليوم."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="شركات فعّالة" value={<Num>{activeAgencies}</Num>} hint={<><Num>{agenciesReview}</Num> بانتظار المراجعة</>} icon={Building} />
        <Stat label="إعلانات منشورة" value={<Num>{published}</Num>} hint={<><Num>{listingsPending}</Num> بانتظار المراجعة</>} icon={Store} />
        <Stat label="مستخدمو السوق" value={<Num>{seekers}</Num>} hint="حسابات الباحثين عن عقار" icon={UserRound} />
        <Stat label="طلبات هذا الشهر" value={<Num>{leadsMonth}</Num>} hint="عبر كل الشركات" icon={Inbox} />
      </div>

      <Card title="بحاجة لقرارك" className="mt-6" bodyClassName="p-0!">
        <div className="grid grid-cols-2 md:grid-cols-4 [&>*]:border-line md:[&>*:not(:last-child)]:border-e">
          <QueueCount href="/admin/agencies" label="شركات قيد المراجعة" n={agenciesReview} icon={Building} />
          <QueueCount href="/admin/listings" label="إعلانات بانتظار النشر" n={listingsPending} icon={FileCheck2} />
          <QueueCount href="/admin/verifications" label="توثيقات ميدانية" n={verificationsPending} icon={MapPinCheck} />
          <QueueCount href="/admin/tickets" label="بلاغات مفتوحة" n={openTickets} icon={LifeBuoy} />
        </div>
        {queueEmpty ? (
          <div className="border-t border-line">
            <EmptyState icon={FileCheck2} title="لا شيء بانتظارك" description="كل الطلبات والإعلانات والبلاغات تمت معالجتها." />
          </div>
        ) : (
          <div className="grid border-t border-line md:grid-cols-2 xl:grid-cols-4 [&>*]:border-line max-xl:[&>*]:border-b xl:[&>*:not(:last-child)]:border-e">
            <QueueList title="الشركات" href="/admin/agencies" empty="لا شركات جديدة">
              {qAgencies.map((a) => (
                <QueueItem key={a.id} href={`/admin/agencies/${a.id}`} title={a.nameAr} meta={a.licenseNumber ? "الإجازة مرفقة" : "بدون رقم إجازة"} when={a.createdAt} stale={stale} />
              ))}
            </QueueList>
            <QueueList title="الإعلانات" href="/admin/listings" empty="لا إعلانات معلّقة">
              {qListings.map((l) => (
                <QueueItem key={l.id} href="/admin/listings" title={l.titleAr} meta={`${l.agency.nameAr} · ${purposeLabel[l.purpose]}`} when={l.createdAt} stale={stale} />
              ))}
            </QueueList>
            <QueueList title="التوثيق الميداني" href="/admin/verifications" empty="لا توثيقات معلّقة">
              {qVerifications.map((v) => (
                <QueueItem key={v.id} href="/admin/verifications" title={v.listing.titleAr} meta={`الوكيل: ${v.agent.name}`} when={v.capturedAt} stale={stale} />
              ))}
            </QueueList>
            <QueueList title="البلاغات" href="/admin/tickets" empty="لا بلاغات مفتوحة">
              {qTickets.map((t) => (
                <QueueItem key={t.id} href="/admin/tickets" title={t.subject} meta={`${kindLabel[t.kind] ?? t.kind} · ${t.fromName}`} when={t.createdAt} stale={stale} />
              ))}
            </QueueList>
          </div>
        )}
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="الشركات حسب الحالة">
          <Bars rows={(Object.keys(agencyStatusLabel) as (keyof typeof agencyStatusLabel)[]).map((k) => ({ label: agencyStatusLabel[k], n: agencyByStatus.find((g) => g.status === k)?._count ?? 0, tone: k === "ACCEPTED" ? "bg-gain" : k === "REJECTED" || k === "SUSPENDED" ? "bg-flag" : "bg-petrol" }))} />
        </Card>
        <Card title="الإعلانات حسب المراجعة">
          <Bars rows={(Object.keys(reviewStateLabel) as (keyof typeof reviewStateLabel)[]).map((k) => ({ label: reviewStateLabel[k], n: listingByReview.find((g) => g.reviewState === k)?._count ?? 0, tone: k === "APPROVED" ? "bg-gain" : k === "REJECTED" ? "bg-flag" : "bg-petrol" }))} />
        </Card>
      </div>

      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-body font-semibold text-ink">أكثر الشركات نشاطاً هذا الشهر</h2>
          <Link href="/admin/agencies?tab=active" className="flex items-center gap-1 text-caption text-petrol hover:underline">كل الشركات <ArrowLeft className="size-3.5" /></Link>
        </div>
        {top.length === 0 ? (
          <div className="rounded-m border border-line bg-surface">
            <EmptyState icon={Inbox} title="لا طلبات هذا الشهر بعد" description="سيظهر ترتيب الشركات حسب الطلبات الواردة إليها." />
          </div>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>الشركة</Th>
                <Th className="text-center">الإعلانات</Th>
                <Th className="text-center">طلبات هذا الشهر</Th>
                <Th className="text-center">متوسط وقت الرد</Th>
              </tr>
            </thead>
            <tbody>
              {top.map((t) => {
                const avg = t._avg.responseTimeSeconds == null ? null : Math.round(t._avg.responseTimeSeconds / 60);
                return (
                  <tr key={t.agencyId}>
                    <Td>
                      <Link href={`/admin/agencies/${t.agencyId}`} className="font-medium text-ink hover:text-petrol">
                        {topAgencies.find((a) => a.id === t.agencyId)?.nameAr ?? "شركة"}
                      </Link>
                    </Td>
                    <Td className="text-center"><Num>{listingGroups.find((g) => g.agencyId === t.agencyId)?._count ?? 0}</Num></Td>
                    <Td className="text-center"><Num className="font-medium">{t._count}</Num></Td>
                    <Td className="text-center">
                      {avg == null ? (
                        <span className="text-caption text-slate">لا ردود بعد</span>
                      ) : (
                        <span className={cx("text-caption", avg > 15 ? "text-flag" : "text-ink")}>
                          <Num>{avg}</Num> دقيقة
                        </span>
                      )}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </section>
    </>
  );
}

function QueueCount({ href, label, n, icon: Icon }: { href: string; label: string; n: number; icon: LucideIcon }) {
  return (
    <Link href={href} className="flex items-center gap-3 px-5 py-4 transition-colors hover:bg-paper/70">
      <span className={cx("grid size-10 place-items-center rounded-full", n > 0 ? "bg-petrol/10 text-petrol" : "bg-paper text-slate")}>
        <Icon className="size-5" strokeWidth={1.75} />
      </span>
      <div>
        <p className="font-display text-title font-semibold text-ink"><Num>{n}</Num></p>
        <p className="text-caption text-slate">{label}</p>
      </div>
    </Link>
  );
}

function QueueList({ title, href, empty, children }: { title: string; href: string; empty: string; children: React.ReactNode[] }) {
  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between px-5 pb-1 pt-4">
        <h3 className="text-caption font-semibold text-ink">{title}</h3>
        <Link href={href} className="text-micro text-petrol hover:underline">فتح الكل</Link>
      </div>
      {children.length === 0 ? <p className="px-5 py-6 text-caption text-slate">{empty}</p> : <ul className="pb-2">{children}</ul>}
    </div>
  );
}

function QueueItem({ href, title, meta, when, stale }: { href: string; title: string; meta: string; when: Date; stale: Date }) {
  return (
    <li>
      <Link href={href} className="block px-5 py-2.5 transition-colors hover:bg-paper/70">
        <p className="truncate text-body font-medium text-ink">{title}</p>
        <p className="flex items-center justify-between gap-2 text-caption text-slate">
          <span className="truncate">{meta}</span>
          <Badge tone={when < stale ? "warn" : "neutral"} className="shrink-0 text-micro">{ago(when)}</Badge>
        </p>
      </Link>
    </li>
  );
}

function Bars({ rows }: { rows: { label: string; n: number; tone: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[130px_1fr_40px] items-center gap-3 text-caption">
          <span className="truncate text-slate">{r.label}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-paper">
            <span className={cx("block h-full rounded-full", r.tone)} style={{ width: `${(r.n / max) * 100}%` }} />
          </span>
          <Num className="text-end font-medium text-ink">{r.n}</Num>
        </li>
      ))}
    </ul>
  );
}
