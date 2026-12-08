import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { AlarmClock, CalendarCheck2, CheckCircle2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, isAgent, isManager, CRM } from "@/lib/session";
import { fmtDateTime, fmtPhone } from "@/lib/format";
import { Avatar, Card, EmptyState, Num, PageHeader, Select, Tabs, btn } from "@/components/ui";
import { WhatsAppButton } from "@/components/crm/WhatsAppButton";
import { ActivityControls } from "@/components/crm/ActivityControls";
import { DueBadge, activityMeta } from "../leads/_lib/ui";

const str = (v: unknown) => (typeof v === "string" ? v : "");

export default async function FollowupsPage({ searchParams }: PageProps<"/app/followups">) {
  const user = await requireAgency(CRM);
  const sp = await searchParams;
  const manager = isManager(user.role);
  const scope = manager && sp.scope === "team" ? "team" : "mine";
  const member = scope === "team" ? str(sp.user) : "";
  const view = sp.view === "done" ? "done" : "open";

  const who: Prisma.ActivityWhereInput = scope === "mine" ? { authorId: user.id } : member ? { authorId: member } : {};
  // Agents never see follow-ups on leads that moved to someone else.
  const leadGuard: Prisma.ActivityWhereInput = isAgent(user.role) ? { OR: [{ leadId: null }, { lead: { agentId: user.id } }] } : {};
  const since = new Date();
  since.setDate(since.getDate() - 14);
  const where: Prisma.ActivityWhereInput = {
    agencyId: user.agencyId,
    dueAt: { not: null },
    ...who,
    ...leadGuard,
    ...(view === "done" ? { isDone: true, doneAt: { gte: since } } : { isDone: false }),
  };

  const [items, team, templates, openCount] = await Promise.all([
    prisma.activity.findMany({
      where,
      orderBy: view === "done" ? { doneAt: "desc" } : { dueAt: "asc" },
      take: 300,
      include: {
        author: { select: { name: true } },
        client: { select: { id: true, name: true, phone: true } },
        lead: { select: { id: true, client: { select: { id: true, name: true, phone: true } }, project: { select: { nameAr: true } } } },
      },
    }),
    manager
      ? prisma.user.findMany({ where: { agencyId: user.agencyId, isActive: true, canLogin: true, role: { in: ["AGENCY_OWNER", "MANAGER", "AGENT", "RENTAL_AGENT"] } }, orderBy: { name: "asc" }, select: { id: true, name: true } })
      : [],
    prisma.whatsappTemplate.findMany({ where: { agencyId: user.agencyId }, orderBy: [{ sort: "asc" }, { name: "asc" }], select: { id: true, name: true, body: true } }),
    prisma.activity.count({ where: { ...where, isDone: false, doneAt: undefined } }),
  ]);

  const now = new Date();
  const endToday = new Date(new Date().setHours(23, 59, 59, 999));
  const groups =
    view === "done"
      ? [{ key: "done", title: "تمّت خلال آخر 14 يوماً", rows: items }]
      : [
          { key: "overdue", title: "متأخرة", rows: items.filter((a) => a.dueAt! < now) },
          { key: "today", title: "اليوم", rows: items.filter((a) => a.dueAt! >= now && a.dueAt! <= endToday) },
          { key: "upcoming", title: "القادمة", rows: items.filter((a) => a.dueAt! > endToday) },
        ];
  const qs = (patch: Record<string, string>) => {
    const p = new URLSearchParams({ scope, view, ...(member ? { user: member } : {}), ...patch });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    return `/app/followups?${p}`;
  };

  return (
    <>
      <PageHeader title="المتابعات" description="كل موعد اتصال أو معاينة أو اجتماع مجدول، مرتباً حسب وقته. علّم ما أنجزته أو أجّله." />

      <div className="flex flex-wrap items-end justify-between gap-x-4">
        <Tabs
          active={view}
          items={[
            { key: "open", label: "المفتوحة", href: qs({ view: "open" }), count: openCount },
            { key: "done", label: "المنجزة", href: qs({ view: "done" }) },
          ]}
        />
        {manager && (
          <form action="/app/followups" className="mb-5 flex flex-wrap items-center gap-2">
            <input type="hidden" name="view" value={view} />
            <Select name="scope" aria-label="النطاق" defaultValue={scope} options={[{ value: "mine", label: "متابعاتي" }, { value: "team", label: "الفريق" }]} className="w-auto!" />
            <Select name="user" aria-label="الموظف" defaultValue={member} placeholder="كل الموظفين" options={team.map((u) => ({ value: u.id, label: u.name }))} className="w-auto!" />
            <button type="submit" className={btn("secondary")}>عرض</button>
          </form>
        )}
      </div>

      {items.length === 0 ? (
        <Card>
          {view === "done" ? (
            <EmptyState icon={CheckCircle2} title="لا متابعات منجزة مؤخراً" description="ما تعلّمه «تمّت» يظهر هنا لمدة أسبوعين ويمكنك التراجع عنه." />
          ) : (
            <EmptyState icon={CalendarCheck2} title="لا متابعات مفتوحة" description="جدول متابعة من صفحة الطلب أو العميل لتظهر هنا في موعدها، مع تذكير قبل ساعة." action={<Link href="/app/leads" className={btn("secondary")}>الذهاب إلى الطلبات</Link>} />
          )}
        </Card>
      ) : (
        <div className="space-y-6">
          {groups.map((g) => (
            <Card
              key={g.key}
              title={<span className="flex items-center gap-2">{g.key === "overdue" && <AlarmClock className="size-4 text-flag" />}{g.title} <Num className="text-body font-normal text-slate">{g.rows.length}</Num></span>}
              bodyClassName="p-0"
            >
              {g.rows.length === 0 ? (
                <p className="px-6 pb-5 text-caption text-slate">{g.key === "overdue" ? "لا شيء متأخر. عمل ممتاز." : g.key === "today" ? "لا مواعيد متبقية اليوم." : "لا مواعيد قادمة بعد."}</p>
              ) : (
                <ul className="divide-y divide-line">
                  {g.rows.map((a) => {
                    const c = a.client ?? a.lead?.client ?? null;
                    const Icon = activityMeta[a.type].icon;
                    const href = a.leadId ? `/app/leads/${a.leadId}` : c ? `/app/clients/${c.id}` : null;
                    return (
                      <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-6 py-3.5">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-petrol/10 text-petrol">
                          <Icon className="size-4" strokeWidth={1.75} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-x-2 text-body">
                            {href ? <Link href={href} className="font-medium text-ink hover:text-petrol">{c?.name ?? "بلا عميل"}</Link> : <span className="font-medium text-ink">بلا عميل</span>}
                            {c && <Num className="text-caption text-slate">{fmtPhone(c.phone)}</Num>}
                            {a.lead?.project && <span className="text-caption text-slate">· {a.lead.project.nameAr}</span>}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-caption text-slate">
                            {activityMeta[a.type].label}: {a.body}
                          </p>
                        </div>
                        {scope === "team" && (
                          <span className="flex items-center gap-1.5 text-caption text-slate">
                            <Avatar name={a.author?.name ?? "؟"} size="sm" /> {a.author?.name ?? "محذوف"}
                          </span>
                        )}
                        {view === "done" ? (
                          <span className="text-caption text-slate">أُنجزت <Num>{fmtDateTime(a.doneAt)}</Num></span>
                        ) : (
                          <DueBadge dueAt={a.dueAt!} />
                        )}
                        {c && <WhatsAppButton phone={c.phone} clientName={c.name} templates={templates} size="sm" label="" />}
                        <ActivityControls id={a.id} dueAt={a.dueAt!.toISOString()} isDone={a.isDone} canDelete={a.authorId === user.id || manager} />
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
