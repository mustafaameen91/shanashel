import Link from "next/link";
import type { Prisma, ViewingStatus } from "@prisma/client";
import { CalendarClock, CalendarDays, CalendarRange, Hourglass, Phone, X } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, isAgent as isAgentRole, CRM } from "@/lib/session";
import { fmtPhone, fmtTime } from "@/lib/format";
import { viewingStatusLabel } from "@/lib/labels";
import { Avatar, Badge, Card, EmptyState, Num, PageHeader, Tabs, cx, type Tone } from "@/components/ui";
import { ConfirmButton, SubmitButton } from "@/components/client";
import { BookViewingDialog, CompleteViewingDialog, RejectViewingDialog, RescheduleViewingDialog } from "./ViewingDialogs";
import { WhatsAppButton } from "@/components/crm/WhatsAppButton";
import { cancelViewing, confirmViewing, noShowViewing } from "./actions";

const statusTone: Record<ViewingStatus, Tone> = {
  REQUESTED: "warn", CONFIRMED: "petrol", COMPLETED: "gain", NO_SHOW: "flag", CANCELLED: "neutral", RESCHEDULED: "warn", REJECTED: "flag",
};
const dayKey = (d: Date) => d.toLocaleDateString("en-CA"); // local YYYY-MM-DD
const dayFmt = new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { weekday: "long", day: "numeric", month: "long" });

function dayLabel(key: string) {
  const today = new Date();
  const tomorrow = new Date(Date.now() + 864e5);
  const yesterday = new Date(Date.now() - 864e5);
  if (key === dayKey(today)) return "اليوم";
  if (key === dayKey(tomorrow)) return "غداً";
  if (key === dayKey(yesterday)) return "أمس";
  return dayFmt.format(new Date(`${key}T12:00:00`));
}

export default async function ViewingsPage({ searchParams }: PageProps<"/app/viewings">) {
  const user = await requireAgency(CRM);
  const sp = await searchParams;
  const past = sp.past === "1";
  const listingFilter = typeof sp.listing === "string" ? sp.listing : "";
  const a = user.agencyId;
  const isAgent = isAgentRole(user.role);
  const mine = isAgent ? { agentId: user.id } : {};

  const todayStart = new Date(new Date().setHours(0, 0, 0, 0));
  const tomorrowStart = new Date(todayStart.getTime() + 864e5);
  const weekEnd = new Date(todayStart.getTime() + 7 * 864e5);
  const open = { in: ["REQUESTED", "CONFIRMED", "RESCHEDULED"] as ViewingStatus[] };

  const where: Prisma.ViewingWhereInput = {
    agencyId: a,
    ...mine,
    ...(listingFilter ? { listingId: listingFilter } : {}),
    scheduledAt: past ? { lt: todayStart } : { gte: todayStart },
  };

  const [viewings, todayCount, weekCount, awaiting, clients, listings, agents, filterListing, templates] = await Promise.all([
    prisma.viewing.findMany({
      where,
      orderBy: { scheduledAt: past ? "desc" : "asc" },
      take: past ? 100 : 300,
      include: {
        client: { select: { id: true, name: true, phone: true } },
        listing: { select: { id: true, titleAr: true, districtAr: true, imageUrl: true, referenceCode: true } },
        agent: { select: { name: true } },
      },
    }),
    prisma.viewing.count({ where: { agencyId: a, ...mine, status: open, scheduledAt: { gte: todayStart, lt: tomorrowStart } } }),
    prisma.viewing.count({ where: { agencyId: a, ...mine, status: open, scheduledAt: { gte: todayStart, lt: weekEnd } } }),
    prisma.viewing.count({ where: { agencyId: a, ...mine, status: "REQUESTED", scheduledAt: { gte: todayStart } } }),
    prisma.client.findMany({ where: { agencyId: a }, orderBy: { name: "asc" }, select: { id: true, name: true, phone: true } }),
    prisma.listing.findMany({ where: { agencyId: a, status: { notIn: ["ARCHIVED", "SOLD", "RENTED"] } }, orderBy: { createdAt: "desc" }, select: { id: true, titleAr: true, districtAr: true, referenceCode: true } }),
    isAgent ? null : prisma.user.findMany({ where: { agencyId: a, isActive: true, role: { in: CRM } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    listingFilter ? prisma.listing.findFirst({ where: { id: listingFilter, agencyId: a }, select: { titleAr: true } }) : null,
    prisma.whatsappTemplate.findMany({ where: { agencyId: a }, orderBy: { sort: "asc" }, select: { id: true, name: true, body: true } }),
  ]);
  const today = dayKey(new Date());

  const groups = new Map<string, typeof viewings>();
  for (const v of viewings) {
    const k = dayKey(v.scheduledAt);
    groups.set(k, [...(groups.get(k) ?? []), v]);
  }
  const qs = (p: boolean) => `/app/viewings?${new URLSearchParams({ ...(p ? { past: "1" } : {}), ...(listingFilter ? { listing: listingFilter } : {}) })}`;

  const agentOpts = agents?.map((u) => ({ value: u.id, label: u.id === user.id ? `${u.name} (أنا)` : u.name })) ?? null;
  if (agentOpts) agentOpts.sort((x, y) => (x.value === user.id ? -1 : y.value === user.id ? 1 : 0));

  return (
    <>
      <PageHeader
        title="المعاينات"
        description={isAgent ? "جدول معايناتك مع العملاء." : "جدول معاينات الفريق مع العملاء."}
        actions={
          <BookViewingDialog
            today={today}
            defaultListingId={filterListing ? listingFilter : undefined}
            clients={clients.map((c) => ({ value: c.id, label: `${c.name} · ${fmtPhone(c.phone)}` }))}
            listings={listings.map((l) => ({ value: l.id, label: `${l.titleAr} · ${l.districtAr} (${l.referenceCode})` }))}
            agents={agentOpts}
          />
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {[
          { icon: CalendarClock, label: "اليوم", value: todayCount },
          { icon: CalendarRange, label: "خلال 7 أيام", value: weekCount },
          { icon: Hourglass, label: "بانتظار التأكيد", value: awaiting, warn: awaiting > 0 },
        ].map((c) => (
          <span key={c.label} className={cx("inline-flex items-center gap-2 rounded-s border px-3 py-2 text-body", c.warn ? "border-flag/25 bg-flag/[0.05] text-flag" : "border-line bg-surface text-ink")}>
            <c.icon className={cx("size-4", c.warn ? "text-flag" : "text-slate")} strokeWidth={1.75} />
            {c.label}
            <Num className="font-display font-semibold">{c.value}</Num>
          </span>
        ))}
      </div>

      <Tabs
        active={past ? "past" : "upcoming"}
        items={[
          { key: "upcoming", label: "القادمة", href: qs(false) },
          { key: "past", label: "السابقة", href: qs(true) },
        ]}
      />

      {filterListing && (
        <p className="mb-4 flex items-center gap-2 text-caption text-slate">
          معاينات العقار: <span className="font-medium text-ink">{filterListing.titleAr}</span>
          <Link href={past ? "/app/viewings?past=1" : "/app/viewings"} className="inline-flex items-center gap-1 rounded-s px-1.5 py-0.5 text-petrol hover:bg-petrol/5">
            <X className="size-3.5" /> عرض الكل
          </Link>
        </p>
      )}

      {viewings.length === 0 ? (
        <Card>
          <EmptyState
            icon={CalendarDays}
            title={past ? "لا معاينات سابقة" : "لا معاينات قادمة"}
            description={past ? "المعاينات التي مرّ موعدها تظهر هنا مع نتائجها." : "احجز معاينة لعميل على أحد إعلاناتك وستظهر هنا مرتّبة حسب اليوم."}
            action={past ? undefined : <span className="text-caption text-slate">استخدم زر «حجز معاينة» في الأعلى</span>}
          />
        </Card>
      ) : (
        <div className="space-y-6">
          {[...groups].map(([key, items]) => (
            <section key={key}>
              <h2 className="mb-2 flex items-baseline gap-2 font-display text-body font-semibold text-ink">
                {dayLabel(key)}
                {(dayLabel(key) === "اليوم" || dayLabel(key) === "غداً" || dayLabel(key) === "أمس") && (
                  <span className="text-caption font-normal text-slate">{dayFmt.format(items[0].scheduledAt)}</span>
                )}
                <Num className="text-caption font-normal text-slate">· {items.length}</Num>
              </h2>
              <ul className="divide-y divide-line overflow-hidden rounded-m border border-line bg-surface">
                {items.map((v) => {
                  const closed = !["REQUESTED", "CONFIRMED", "RESCHEDULED"].includes(v.status);
                  const hhmm = v.scheduledAt.toTimeString().slice(0, 5);
                  return (
                    <li key={v.id} className={cx("grid items-center gap-4 px-4 py-3 lg:grid-cols-[72px_minmax(0,1fr)_minmax(0,1.3fr)_150px_340px]", closed && "bg-paper/40")}>
                      <div className="text-center">
                        <p className={cx("num font-display text-title font-semibold", closed ? "text-slate" : "text-ink")}>{fmtTime(v.scheduledAt).replace(/\s?[صم]$/, "")}</p>
                        <p className="text-micro text-slate">{v.scheduledAt.getHours() < 12 ? "صباحاً" : "مساءً"}</p>
                      </div>

                      <div className="min-w-0 border-line lg:border-s lg:ps-4">
                        <Link href={`/app/clients/${v.client.id}`} className="block truncate font-medium text-ink hover:text-petrol">{v.client.name}</Link>
                        <span className="flex items-center gap-1">
                          <a href={`tel:${v.client.phone}`} className="inline-flex items-center gap-1 text-caption text-slate hover:text-petrol">
                            <Phone className="size-3.5" /> <Num>{fmtPhone(v.client.phone)}</Num>
                          </a>
                          <WhatsAppButton phone={v.client.phone} clientName={v.client.name} templates={templates} size="sm" label="" />
                        </span>
                      </div>

                      <Link href={`/app/listings/${v.listing.id}`} className="group flex min-w-0 items-center gap-3">
                        {v.listing.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={v.listing.imageUrl} alt="" loading="lazy" className="size-12 shrink-0 rounded-s object-cover" />
                        ) : (
                          <span className="size-12 shrink-0 rounded-s bg-paper" />
                        )}
                        <span className="min-w-0">
                          <span className="block truncate text-body text-ink group-hover:text-petrol">{v.listing.titleAr}</span>
                          <span className="block truncate text-caption text-slate">{v.listing.districtAr} · <Num>{v.listing.referenceCode}</Num></span>
                        </span>
                      </Link>

                      <div className="flex min-w-0 items-center gap-2">
                        {v.agent ? <><Avatar name={v.agent.name} size="sm" /><span className="truncate text-caption text-ink">{v.agent.name}</span></> : <span className="text-caption text-slate">غير مُسند</span>}
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <Badge tone={statusTone[v.status]}>{viewingStatusLabel[v.status]}</Badge>
                        {v.status === "REQUESTED" && (
                          <>
                            <form action={confirmViewing}>
                              <input type="hidden" name="id" value={v.id} />
                              <SubmitButton size="sm">تأكيد</SubmitButton>
                            </form>
                            <RescheduleViewingDialog id={v.id} clientName={v.client.name} today={today} date={dayKey(v.scheduledAt)} time={hhmm} />
                            <RejectViewingDialog id={v.id} clientName={v.client.name} />
                          </>
                        )}
                        {v.status === "RESCHEDULED" && (
                          <>
                            <form action={confirmViewing}>
                              <input type="hidden" name="id" value={v.id} />
                              <SubmitButton size="sm">تأكيد الموعد</SubmitButton>
                            </form>
                            <RescheduleViewingDialog id={v.id} clientName={v.client.name} today={today} date={dayKey(v.scheduledAt)} time={hhmm} />
                            <ConfirmButton action={cancelViewing} fields={{ id: v.id }} confirm={`إلغاء معاينة ${v.client.name}؟`} variant="ghost">إلغاء</ConfirmButton>
                          </>
                        )}
                        {v.status === "CONFIRMED" && (
                          <>
                            <CompleteViewingDialog id={v.id} clientName={v.client.name} />
                            <ConfirmButton action={noShowViewing} fields={{ id: v.id }} confirm={`تسجيل أن ${v.client.name} لم يحضر؟`} variant="secondary">لم يحضر</ConfirmButton>
                            <RescheduleViewingDialog id={v.id} clientName={v.client.name} today={today} date={dayKey(v.scheduledAt)} time={hhmm} />
                            <ConfirmButton action={cancelViewing} fields={{ id: v.id }} confirm={`إلغاء معاينة ${v.client.name}؟`} variant="ghost">إلغاء</ConfirmButton>
                          </>
                        )}
                      </div>

                      {(v.outcome || v.note || v.agencyNote) && (
                        <p className="flex flex-wrap gap-x-4 text-caption text-slate lg:col-span-4 lg:col-start-2 lg:ps-4">
                          {v.outcome ? <span><span className="font-medium text-ink">النتيجة: </span>{v.outcome}</span> : v.note ? <span><span className="font-medium text-ink">ملاحظة: </span>{v.note}</span> : null}
                          {v.agencyNote && <span><span className="font-medium text-ink">{v.status === "REJECTED" ? "سبب الرفض: " : "ملاحظة للعميل: "}</span>{v.agencyNote}</span>}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
