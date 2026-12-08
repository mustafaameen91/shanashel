import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, CalendarClock, HandCoins, IdCard, Inbox, Mail, MapPin, Phone, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, isAgent, isCrm, isFinance, isManager } from "@/lib/session";
import { fmtDate, fmtDateTime, fmtPhone } from "@/lib/format";
import { fmtIqd } from "@/lib/money";
import { purposeLabel, sourceLabel, viewingStatusLabel } from "@/lib/labels";
import { Avatar, Badge, Card, EmptyState, LinkButton, Num, PageHeader, Td, Th, cx } from "@/components/ui";
import { ConfirmButton } from "@/components/client";
import { WhatsAppButton } from "@/components/crm/WhatsAppButton";
import { ClientTagEditor } from "@/components/crm/TagChips";
import { ActivityLogForm } from "@/components/crm/ActivityLogForm";
import { ActivityControls } from "@/components/crm/ActivityControls";
import { deleteClient } from "../actions";
import { StageChip, Timeline } from "../../leads/_lib/ui";
import { EditClientDialog } from "../client-dialogs";

const PROTECTED = ["SYSTEM", "STAGE_CHANGE", "ASSIGNMENT"];

export default async function ClientPage({ params, searchParams }: PageProps<"/app/clients/[id]">) {
  const user = await requireAgency();
  const { id } = await params;
  const sp = await searchParams;
  const leadFilter = typeof sp.lead === "string" ? sp.lead : "";
  const agent = isAgent(user.role);
  const manager = isManager(user.role);
  const mine = agent ? { agentId: user.id } : {};
  const finance = isFinance(user.role);
  const crm = isCrm(user.role);

  const client = await prisma.client.findFirst({
    where: { id, agencyId: user.agencyId, ...(agent ? { leads: { some: mine } } : {}) },
    include: {
      leads: {
        where: mine,
        orderBy: { createdAt: "desc" },
        include: { stage: true, agent: { select: { name: true } }, listing: { select: { titleAr: true } }, project: { select: { nameAr: true } } },
      },
      viewings: { where: mine, orderBy: { scheduledAt: "desc" }, include: { listing: { select: { titleAr: true, districtAr: true } }, agent: { select: { name: true } } } },
      tags: { select: { id: true, name: true, color: true }, orderBy: { name: "asc" } },
      activities: {
        where: { ...(agent ? { OR: [{ leadId: null }, { lead: { agentId: user.id } }] } : {}), ...(leadFilter ? { leadId: leadFilter } : {}) },
        orderBy: { createdAt: "desc" },
        take: 100,
        include: { author: { select: { name: true } } },
      },
    },
  });
  if (!client) notFound();
  const [sales, allTags, templates] = await Promise.all([
    finance
      ? prisma.sale.findMany({ where: { agencyId: user.agencyId, customerId: client.id }, orderBy: { createdAt: "desc" }, include: { project: { select: { nameAr: true } } } })
      : null,
    prisma.tag.findMany({ where: { agencyId: user.agencyId }, orderBy: { name: "asc" }, select: { id: true, name: true, color: true } }),
    prisma.whatsappTemplate.findMany({ where: { agencyId: user.agencyId }, orderBy: [{ sort: "asc" }, { name: "asc" }], select: { id: true, name: true, body: true } }),
  ]);
  const newLeadHref = `/app/leads?new=1&client=${client.id}`;
  const leadLabel = (l: (typeof client.leads)[number]) => l.listing?.titleAr ?? l.project?.nameAr ?? "طلب عام";

  return (
    <>
      <PageHeader
        back={{ href: "/app/clients", label: "العملاء" }}
        title={client.name}
        description={<>عميل منذ {fmtDate(client.createdAt)} · <Num>{client.leads.length}</Num> طلب</>}
        actions={
          <>
            {crm && <WhatsAppButton phone={client.phone} clientName={client.name} templates={templates} />}
            {crm && <LinkButton href={newLeadHref}>طلب جديد لهذا العميل</LinkButton>}
          </>
        }
      />
      {sp.e === "in_use" && (
        <p role="alert" className="mb-5 flex items-center gap-2 rounded-m bg-flag/[0.07] px-4 py-3 text-body text-flag">
          <AlertTriangle className="size-4 shrink-0" /> لا يمكن حذف عميل لديه طلبات أو مبيعات أو معاينات.
        </p>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
        <aside className="space-y-6">
          <Card title="بيانات التواصل" actions={<EditClientDialog client={client} />}>
            <div className="flex items-center gap-3">
              <Avatar name={client.name} size="lg" />
              <div className="min-w-0">
                <p className="truncate font-display text-title font-semibold text-ink">{client.name}</p>
                <div className="mt-1.5">
                  <ClientTagEditor clientId={client.id} tags={client.tags} all={allTags} />
                </div>
              </div>
            </div>
            <ul className="mt-5 space-y-3 text-body">
              <li className="flex items-center gap-3">
                <Phone className="size-4 text-slate" />
                <a href={`tel:${client.phone}`} className="text-ink hover:text-petrol"><Num>{fmtPhone(client.phone)}</Num></a>
              </li>
              {client.altPhone && (
                <li className="flex items-center gap-3">
                  <Phone className="size-4 text-slate" />
                  <a href={`tel:${client.altPhone}`} className="text-ink hover:text-petrol"><Num>{fmtPhone(client.altPhone)}</Num></a>
                  <span className="ms-auto text-caption text-slate">هاتف ثانٍ</span>
                </li>
              )}
              {client.email && (
                <li className="flex items-center gap-3">
                  <Mail className="size-4 text-slate" />
                  <a href={`mailto:${client.email}`} className="truncate text-ink hover:text-petrol"><Num>{client.email}</Num></a>
                </li>
              )}
              {client.address && (
                <li className="flex items-start gap-3">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-slate" />
                  <span className="text-ink">{client.address}</span>
                </li>
              )}
              {client.nationalIdNo && (
                <li className="flex items-center gap-3">
                  <IdCard className="size-4 text-slate" />
                  <Num className="text-ink">{client.nationalIdNo}</Num>
                  <span className="ms-auto text-caption text-slate">الهوية الوطنية</span>
                </li>
              )}
            </ul>
          </Card>
          <Card title="ملاحظات">
            {client.notes ? <p className="whitespace-pre-line text-body text-ink">{client.notes}</p> : <p className="text-caption text-slate">لا ملاحظات. أضفها من «تعديل» لتبقى أمام كل الفريق.</p>}
          </Card>
          {manager && client.leads.length === 0 && client.viewings.length === 0 && !sales?.length && (
            <div className="flex justify-end">
              <ConfirmButton action={deleteClient} fields={{ clientId: client.id }} confirm="حذف العميل وسجل نشاطاته نهائياً؟">
                <Trash2 className="size-3.5" /> حذف العميل
              </ConfirmButton>
            </div>
          )}
        </aside>

        <div className="space-y-6">
          <Card title="الطلبات" bodyClassName="p-0">
            {client.leads.length === 0 ? (
              <EmptyState icon={Inbox} title="لا طلبات لهذا العميل" action={crm ? <LinkButton href={newLeadHref} size="sm">طلب جديد لهذا العميل</LinkButton> : undefined} />
            ) : (
              <table className="w-full text-body">
                <thead><tr><Th>العقار أو المشروع</Th><Th>المصدر</Th><Th>الوكيل</Th><Th>المرحلة</Th><Th>التاريخ</Th></tr></thead>
                <tbody>
                  {client.leads.map((l) => (
                    <tr key={l.id} className={cx("group relative", crm && "transition-colors hover:bg-paper/70")}>
                      <Td>
                        {crm ? (
                          <Link href={`/app/leads/${l.id}`} className="font-medium text-ink after:absolute after:inset-0 group-hover:text-petrol">
                            {leadLabel(l)}
                          </Link>
                        ) : (
                          <span className="font-medium text-ink">{leadLabel(l)}</span>
                        )}
                        <p className="text-caption text-slate">{purposeLabel[l.purpose]}{l.budgetIqd ? <> · <Num>{fmtIqd(l.budgetIqd)}</Num></> : null}</p>
                      </Td>
                      <Td><Badge tone={l.source === "LISTING" ? "petrol" : "neutral"}>{sourceLabel[l.source]}</Badge></Td>
                      <Td className="text-ink">{l.agent?.name ?? <span className="text-slate">غير مُسند</span>}</Td>
                      <Td><StageChip name={l.stage.name} color={l.stage.color} /></Td>
                      <Td className="text-caption text-slate">{fmtDate(l.createdAt)}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          <Card title="المعاينات" bodyClassName="p-0">
            {client.viewings.length === 0 ? (
              <EmptyState icon={CalendarClock} title="لا معاينات بعد" description="المعاينات المحجوزة لهذا العميل ستظهر هنا." />
            ) : (
              <ul className="divide-y divide-line">
                {client.viewings.map((v) => (
                  <li key={v.id} className="flex items-center gap-4 px-5 py-3">
                    <CalendarClock className="size-4 shrink-0 text-slate" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-ink">{v.listing.titleAr}</p>
                      <p className="truncate text-caption text-slate">{v.listing.districtAr} · {fmtDateTime(v.scheduledAt)}{v.agent ? ` · ${v.agent.name}` : ""}</p>
                    </div>
                    <Badge tone={v.status === "COMPLETED" ? "gain" : v.status === "CONFIRMED" ? "petrol" : v.status === "REQUESTED" ? "warn" : "neutral"}>{viewingStatusLabel[v.status]}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {sales && (
            <Card title="المبيعات" bodyClassName="p-0">
              {sales.length === 0 ? (
                <EmptyState icon={HandCoins} title="لا مبيعات لهذا العميل" description="عند نقل أحد طلباته إلى «تم البيع» تُنشأ مسودة بيع هنا." />
              ) : (
                <table className="w-full text-body">
                  <thead><tr><Th>المرجع</Th><Th>المشروع</Th><Th>قيمة البيع</Th><Th>الحالة</Th></tr></thead>
                  <tbody>
                    {sales.map((s) => (
                      <tr key={s.id} className="group relative transition-colors hover:bg-paper/70">
                        <Td>
                          <Link href={`/app/sales/${s.id}`} className="font-medium text-ink after:absolute after:inset-0 group-hover:text-petrol">
                            {s.refNo ? <Num>{s.refNo}</Num> : <span className="text-slate">بلا مرجع</span>}
                          </Link>
                        </Td>
                        <Td>{s.project?.nameAr ?? <span className="text-slate">بلا مشروع</span>}</Td>
                        <Td><Num>{fmtIqd(s.totalPriceIqd)}</Num></Td>
                        <Td>{s.status === "DRAFT" ? <Badge tone="warn">مسودة</Badge> : <Badge tone="gain">مؤكَّد</Badge>}</Td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
          )}

          {crm && (
            <Card title="تسجيل نشاط">
              <ActivityLogForm clientId={client.id} />
            </Card>
          )}

          <Card
            title="سجل النشاطات"
            actions={
              client.leads.length > 1 ? (
                <nav className="flex flex-wrap gap-1" aria-label="تصفية حسب الطلب">
                  <Link href={`/app/clients/${client.id}`} className={cx("rounded-full px-2.5 py-1 text-caption", !leadFilter ? "bg-petrol/10 font-medium text-petrol" : "text-slate hover:bg-paper")}>الكل</Link>
                  {client.leads.map((l) => (
                    <Link key={l.id} href={`/app/clients/${client.id}?lead=${l.id}`} className={cx("max-w-[160px] truncate rounded-full px-2.5 py-1 text-caption", leadFilter === l.id ? "bg-petrol/10 font-medium text-petrol" : "text-slate hover:bg-paper")}>
                      {leadLabel(l)}
                    </Link>
                  ))}
                </nav>
              ) : undefined
            }
          >
            <Timeline
              items={client.activities.map((a) => ({ ...a, context: a.leadId && !leadFilter ? (client.leads.find((l) => l.id === a.leadId) ? leadLabel(client.leads.find((l) => l.id === a.leadId)!) : null) : null }))}
              emptyHint={leadFilter ? "لا نشاطات على هذا الطلب بعد." : "المكالمات والملاحظات وتغييرات المراحل على طلبات العميل تظهر هنا."}
              actions={(a) => {
                const act = client.activities.find((x) => x.id === a.id)!;
                if (!crm || (act.authorId !== user.id && !manager)) return null;
                const canDelete = !PROTECTED.includes(act.type);
                if (!act.dueAt && !canDelete) return null;
                return <ActivityControls id={act.id} dueAt={act.dueAt?.toISOString() ?? null} isDone={act.isDone} canDelete={canDelete} />;
              }}
            />
          </Card>
        </div>
      </div>
    </>
  );
}
