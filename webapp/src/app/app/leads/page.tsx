import Link from "next/link";
import type { Prisma, Track } from "@prisma/client";
import { AlarmClock, AlertTriangle, Clock, Inbox, Repeat, Search, UserPlus } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, isManager, isAgent, allowedTracks, CRM } from "@/lib/session";
import { fmtPhone, fmtDateTime } from "@/lib/format";
import { sourceLabel, trackLabel } from "@/lib/labels";
import { BOUNCE_ALERT, canWorkTrack } from "@/lib/leads";
import { Avatar, Badge, EmptyState, Input, Num, PageHeader, Select, Stat, Table, Tabs, Td, Th, btn, cx } from "@/components/ui";
import { NewLeadDialog } from "@/components/crm/LeadForm";
import { loadLeadFormOptions } from "@/components/crm/lead-form-data";
import { WhatsAppButton } from "@/components/crm/WhatsAppButton";
import { SlaState, StageChip } from "./_lib/ui";
import { leadScope } from "./_lib/stage";

const TABS = [
  { key: "waiting", label: "بانتظار الرد" },
  { key: "all", label: "المفتوحة" },
  { key: "due", label: "متابعات مستحقة" },
  { key: "closed", label: "مغلقة" },
] as const;
type TabKey = (typeof TABS)[number]["key"];
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export default async function LeadsPage({ searchParams }: PageProps<"/app/leads">) {
  const user = await requireAgency(CRM);
  const sp = await searchParams;
  const manager = isManager(user.role);
  const tracks = allowedTracks(user.role);
  const listingId = str(sp.listing);
  const tab: TabKey = TABS.some((t) => t.key === sp.tab) ? (sp.tab as TabKey) : listingId ? "all" : "waiting";
  const q = str(sp.q);
  const track = tracks.includes(sp.track as Track) ? (sp.track as Track) : tracks.length === 1 ? tracks[0] : null;
  const agent = manager ? str(sp.agent) : "";
  const prefillClientId = str(sp.client);

  // Filters shared by the KPI tiles, the tab counts and the table.
  const scope: Prisma.LeadWhereInput = {
    ...leadScope(user),
    ...(listingId ? { listingId } : {}),
    ...(track ? { track } : {}),
    ...(agent ? { agentId: agent === "none" ? null : agent } : {}),
  };
  const now = new Date();
  const endOfToday = new Date(new Date().setHours(23, 59, 59, 999));
  const tabWhere: Record<TabKey, Prisma.LeadWhereInput> = {
    waiting: { respondedAt: null, closedAt: null },
    all: { closedAt: null },
    due: { closedAt: null, nextActionAt: { lte: endOfToday } },
    closed: { closedAt: { not: null } },
  };
  const digits = q.replace(/\D/g, "").replace(/^(00964|964|0)/, "");
  const search: Prisma.LeadWhereInput = q
    ? { client: { OR: [{ name: { contains: q } }, ...(digits.length >= 3 ? [{ phone: { contains: digits } }, { altPhone: { contains: digits } }] : [])] } }
    : {};

  const [leads, counts, kpi, team, templates, options, prefill] = await Promise.all([
    prisma.lead.findMany({
      where: { ...scope, ...tabWhere[tab], ...search },
      orderBy: tab === "due" ? { nextActionAt: "asc" } : tab === "waiting" ? [{ slaDueAt: "asc" }, { createdAt: "asc" }] : { createdAt: "desc" },
      take: 200, // shortcut: no pagination, fine below a few hundred leads per tab; search narrows the rest
      include: {
        client: { select: { name: true, phone: true } },
        stage: { select: { name: true, color: true } },
        agent: { select: { name: true } },
        listing: { select: { titleAr: true } },
        project: { select: { nameAr: true } },
      },
    }),
    Promise.all(TABS.map((t) => prisma.lead.count({ where: { ...scope, ...tabWhere[t.key] } }))),
    Promise.all([
      prisma.lead.count({ where: { ...scope, closedAt: null } }),
      prisma.lead.count({ where: { ...scope, closedAt: null, respondedAt: null } }),
      prisma.lead.count({ where: { ...scope, closedAt: null, respondedAt: null, slaDueAt: { lt: now } } }),
      prisma.lead.count({ where: { ...scope, closedAt: null, reassignmentCount: { gte: BOUNCE_ALERT } } }),
    ]),
    manager
      ? prisma.user.findMany({
          where: { agencyId: user.agencyId, isActive: true, canLogin: true, role: { in: ["AGENCY_OWNER", "MANAGER", "AGENT", "RENTAL_AGENT"] } },
          orderBy: { name: "asc" },
          select: { id: true, name: true, role: true },
        })
      : [],
    prisma.whatsappTemplate.findMany({ where: { agencyId: user.agencyId }, orderBy: [{ sort: "asc" }, { name: "asc" }], select: { id: true, name: true, body: true } }),
    loadLeadFormOptions(user),
    prefillClientId
      ? prisma.client.findFirst({
          where: { id: prefillClientId, agencyId: user.agencyId, ...(isAgent(user.role) ? { leads: { some: { agentId: user.id } } } : {}) },
          select: { id: true, name: true, phone: true },
        })
      : null,
  ]);
  const [active, waiting, overdue, bounced] = kpi;

  const qs = (patch: Record<string, string>) => {
    const p = new URLSearchParams({ tab, ...(q ? { q } : {}), ...(listingId ? { listing: listingId } : {}), ...(track ? { track } : {}), ...(agent ? { agent } : {}), ...patch });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    return `/app/leads?${p}`;
  };
  const teamForTrack = team.filter((u) => !track || canWorkTrack(u.role, track));
  const showAgent = !isAgent(user.role);

  return (
    <>
      <PageHeader
        title="الطلبات الواردة"
        description={isAgent(user.role) ? "الطلبات المسندة إليك. رد على الجديد منها قبل انتهاء المهلة." : "كل طلبات العملاء من المنصة والمكتب والهاتف في مكان واحد."}
        actions={
          <>
            <Link href="/app/leads/import" className={btn("secondary")}>استيراد CSV</Link>
            <NewLeadDialog
              options={options}
              auto={sp.new === "1"}
              defaults={prefill ? { clientId: prefill.id, clientName: prefill.name, clientPhone: prefill.phone } : track ? { track } : undefined}
            />
          </>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="طلبات مفتوحة" value={<Num>{active}</Num>} icon={Inbox} />
        <Stat label="بانتظار أول رد" value={<Num>{waiting}</Num>} icon={Clock} />
        <Stat label="تجاوزت مهلة الرد" value={<Num>{overdue}</Num>} icon={AlertTriangle} hint={overdue ? "تُحوَّل تلقائياً للوكيل التالي" : "لا تأخير"} />
        <Stat label="حُوّلت مرتين أو أكثر" value={<Num>{bounced}</Num>} icon={Repeat} hint={bounced ? "تحتاج مراجعة المدير" : undefined} />
      </div>

      <form action="/app/leads" className="mb-4 flex flex-wrap items-end gap-2">
        <input type="hidden" name="tab" value={tab} />
        {listingId && <input type="hidden" name="listing" value={listingId} />}
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate" />
          <Input name="q" defaultValue={q} placeholder="ابحث بالاسم أو الهاتف" className="ps-9" aria-label="بحث" />
        </div>
        {tracks.length > 1 && (
          <Select name="track" aria-label="المسار" defaultValue={track ?? ""} placeholder="كل المسارات" options={tracks.map((t) => ({ value: t, label: `مسار ال${trackLabel[t]}` }))} className="w-auto!" />
        )}
        {manager && (
          <Select
            name="agent"
            aria-label="الموظف"
            defaultValue={agent}
            placeholder="كل الموظفين"
            options={[{ value: "none", label: "غير مُسندة" }, ...teamForTrack.map((u) => ({ value: u.id, label: u.name }))]}
            className="w-auto!"
          />
        )}
        <button type="submit" className={btn("secondary")}>تطبيق</button>
        {(q || agent || (track && tracks.length > 1)) && (
          <Link href={`/app/leads?tab=${tab}${listingId ? `&listing=${listingId}` : ""}`} className={btn("ghost", "sm")}>
            مسح الفلاتر
          </Link>
        )}
      </form>

      <Tabs active={tab} items={TABS.map((t, i) => ({ key: t.key, label: t.label, href: qs({ tab: t.key }), count: counts[i] }))} />

      {leads.length === 0 ? (
        <div className="rounded-m border border-line bg-surface">
          {q || agent ? (
            <EmptyState icon={Search} title="لا نتائج مطابقة" description="لا يوجد طلب يطابق البحث أو الفلتر في هذا التبويب." action={<Link href={`/app/leads?tab=${tab}`} className={btn("secondary")}>عرض كل الطلبات</Link>} />
          ) : tab === "waiting" ? (
            <EmptyState icon={Inbox} title="لا طلبات بانتظار الرد" description="تم التواصل مع كل الطلبات الجديدة. ستظهر هنا الطلبات القادمة فور وصولها." action={<Link href={qs({ tab: "all" })} className={btn("secondary")}>عرض الطلبات المفتوحة</Link>} />
          ) : tab === "due" ? (
            <EmptyState icon={AlarmClock} title="لا متابعات مستحقة اليوم" description="جدول متابعة من صفحة الطلب لتظهر هنا في يومها." action={<Link href="/app/followups" className={btn("secondary")}>كل المتابعات</Link>} />
          ) : tab === "closed" ? (
            <EmptyState icon={Inbox} title="لا طلبات مغلقة بعد" description="الطلبات التي تنتقل إلى مرحلة البيع أو الخسارة تظهر هنا." />
          ) : (
            <EmptyState icon={UserPlus} title="لا طلبات بعد" description="أضف أول طلب يدوياً، أو استورد قائمة، أو انتظر وصول الطلبات من إعلانات شناشيل." action={<Link href="/app/leads?new=1" className={btn("primary")}>طلب جديد</Link>} />
          )}
        </div>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>العميل</Th>
              <Th>المصدر</Th>
              <Th>العقار أو المشروع</Th>
              {showAgent && <Th>الوكيل</Th>}
              <Th>المرحلة</Th>
              <Th>{tab === "due" ? "المتابعة" : "الرد"}</Th>
              <Th><span className="sr-only">تواصل</span></Th>
            </tr>
          </thead>
          <tbody>
            {leads.map((l) => {
              const followLate = l.nextActionAt && l.nextActionAt < now;
              return (
                <tr key={l.id} className="group relative transition-colors hover:bg-paper/70">
                  <Td>
                    <Link href={`/app/leads/${l.id}`} className="flex items-center gap-3 after:absolute after:inset-0">
                      <Avatar name={l.client.name} />
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 truncate font-medium text-ink group-hover:text-petrol">
                          {l.client.name}
                          {l.reassignmentCount >= BOUNCE_ALERT && !l.closedAt && <Badge tone="flag"><Repeat className="size-3" /> <Num>{l.reassignmentCount}</Num></Badge>}
                        </span>
                        <Num className="block text-caption text-slate">{fmtPhone(l.client.phone)}</Num>
                      </span>
                    </Link>
                  </Td>
                  <Td>
                    <Badge tone={l.source === "LISTING" ? "petrol" : "neutral"}>{sourceLabel[l.source]}</Badge>
                    {!track && <p className="mt-1 text-micro text-slate">{trackLabel[l.track]}</p>}
                  </Td>
                  <Td className="max-w-[240px]">
                    <p className="truncate text-ink">{l.listing?.titleAr ?? l.project?.nameAr ?? <span className="text-slate">طلب عام</span>}</p>
                    {l.interest && <p className="truncate text-caption text-slate">{l.interest}</p>}
                  </Td>
                  {showAgent && <Td>{l.agent ? <span className="text-ink">{l.agent.name}</span> : <Badge tone="warn">غير مُسند</Badge>}</Td>}
                  <Td>
                    <StageChip name={l.stage.name} color={l.stage.color} />
                  </Td>
                  <Td>
                    {tab === "due" && l.nextActionAt ? (
                      <div>
                        <Badge tone={followLate ? "flag" : "petrol"}>
                          <AlarmClock className="size-3.5" /> <Num>{fmtDateTime(l.nextActionAt)}</Num>
                        </Badge>
                        {l.nextActionNote && <p className="mt-1 max-w-[200px] truncate text-caption text-slate">{l.nextActionNote}</p>}
                      </div>
                    ) : (
                      <SlaState createdAt={l.createdAt} assignedAt={l.assignedAt} slaDueAt={l.slaDueAt} respondedAt={l.respondedAt} responseTimeSeconds={l.responseTimeSeconds} closed={!!l.closedAt} />
                    )}
                  </Td>
                  <Td className="w-0">
                    <WhatsAppButton phone={l.client.phone} clientName={l.client.name} templates={templates} size="sm" label="" />
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
      {leads.length === 200 && <p className={cx("mt-3 text-caption text-slate")}>تُعرض أول <Num>200</Num> نتيجة. استخدم البحث أو الفلاتر للوصول إلى طلب محدد.</p>}
    </>
  );
}
