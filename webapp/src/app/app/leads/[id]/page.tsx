import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, CheckCircle2, HandCoins, Phone, Repeat, Trash2, UserRound } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, isManager, isFinance, CRM } from "@/lib/session";
import { fmtDate, fmtDateTime, fmtPhone } from "@/lib/format";
import { fmtIqd } from "@/lib/money";
import { channelLabel, purposeLabel, sourceLabel, trackLabel } from "@/lib/labels";
import { BOUNCE_ALERT, canWorkTrack } from "@/lib/leads";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/client";
import { Avatar, Badge, Card, EmptyState, Field, Num, PageHeader, Select, btn } from "@/components/ui";
import { WhatsAppButton } from "@/components/crm/WhatsAppButton";
import { ActivityLogForm } from "@/components/crm/ActivityLogForm";
import { ActivityControls } from "@/components/crm/ActivityControls";
import { SlaState, StageChip, Timeline, fmtDuration } from "../_lib/ui";
import { leadScope } from "../_lib/stage";
import { deleteLead, markResponded, reassignLeadAction, setLeadProject, setStage } from "../actions";
import { EditLeadDialog, LostDialog } from "./lead-dialogs";

const PROTECTED = ["SYSTEM", "STAGE_CHANGE", "ASSIGNMENT"];
const reasonLabel = { ROUND_ROBIN: "توزيع تلقائي", MANUAL: "يدوي", SLA_TIMEOUT: "انتهاء المهلة" } as const;

export default async function LeadPage({ params, searchParams }: PageProps<"/app/leads/[id]">) {
  const user = await requireAgency(CRM);
  const { id } = await params;
  const sp = await searchParams;
  const lead = await prisma.lead.findFirst({
    where: { id, ...leadScope(user) },
    include: {
      client: true,
      stage: true,
      agent: { select: { id: true, name: true } },
      listing: { select: { id: true, titleAr: true, referenceCode: true } },
      project: { select: { id: true, nameAr: true, districtAr: true } },
      sale: { select: { id: true, status: true, refNo: true } },
      activities: { orderBy: { createdAt: "desc" }, take: 200, include: { author: { select: { name: true } } } },
      reassignments: { orderBy: { createdAt: "desc" }, take: 20, include: { fromUser: { select: { name: true } }, toUser: { select: { name: true } } } },
    },
  });
  if (!lead) notFound();

  const manager = isManager(user.role);
  const [stages, team, projects, listings, templates] = await Promise.all([
    prisma.leadStage.findMany({ where: { agencyId: user.agencyId, track: lead.track }, orderBy: { sort: "asc" } }),
    manager
      ? prisma.user.findMany({
          where: { agencyId: user.agencyId, isActive: true, canLogin: true, role: { in: ["AGENCY_OWNER", "MANAGER", "AGENT", "RENTAL_AGENT"] } },
          orderBy: { name: "asc" },
          select: { id: true, name: true, role: true },
        })
      : [],
    prisma.project.findMany({ where: { agencyId: user.agencyId, isActive: true }, orderBy: { nameAr: "asc" }, select: { id: true, nameAr: true } }),
    prisma.listing.findMany({ where: { agencyId: user.agencyId, status: { in: ["AVAILABLE", "RESERVED"] } }, orderBy: { createdAt: "desc" }, take: 300, select: { id: true, titleAr: true, referenceCode: true } }),
    prisma.whatsappTemplate.findMany({ where: { agencyId: user.agencyId }, orderBy: [{ sort: "asc" }, { name: "asc" }], select: { id: true, name: true, body: true } }),
  ]);

  const hidden = <input type="hidden" name="leadId" value={lead.id} />;
  const projectOpts = projects.map((p) => ({ value: p.id, label: p.nameAr }));
  // A deactivated project stays selectable on the lead that already uses it.
  if (lead.project && !projects.some((p) => p.id === lead.project!.id)) projectOpts.unshift({ value: lead.project.id, label: lead.project.nameAr });
  const eligible = team.filter((u) => canWorkTrack(u.role, lead.track) && u.id !== lead.agentId);
  const bounced = lead.reassignmentCount >= BOUNCE_ALERT && !lead.closedAt;
  const effectiveSla = lead.slaMinutes ?? user.agency.defaultSlaMin;

  return (
    <>
      <PageHeader
        back={{ href: "/app/leads", label: "الطلبات الواردة" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {lead.client.name}
            <StageChip name={lead.stage.name} color={lead.stage.color} />
            <Badge>{`مسار ال${trackLabel[lead.track]}`}</Badge>
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Num>{fmtPhone(lead.client.phone)}</Num>
            <span className="text-line">|</span>
            <span>{lead.agent ? `الوكيل: ${lead.agent.name}` : "غير مُسند"}</span>
            <span className="text-line">|</span>
            <SlaState createdAt={lead.createdAt} assignedAt={lead.assignedAt} slaDueAt={lead.slaDueAt} respondedAt={lead.respondedAt} responseTimeSeconds={lead.responseTimeSeconds} closed={!!lead.closedAt} />
          </span>
        }
        actions={
          <>
            <a href={`tel:${lead.client.phone}`} className={btn("secondary")}>
              <Phone className="size-4" /> اتصال
            </a>
            <WhatsAppButton phone={lead.client.phone} clientName={lead.client.name} templates={templates} />
            <EditLeadDialog
              lead={{
                id: lead.id, track: lead.track, source: lead.source, channel: lead.channel, purpose: lead.purpose, interest: lead.interest,
                budget: lead.budgetIqd?.toString() ?? "", value: lead.valueIqd?.toString() ?? "",
                projectId: lead.projectId ?? "", listingId: lead.listingId ?? "", slaMinutes: lead.slaMinutes?.toString() ?? "",
              }}
              sources={Object.entries(sourceLabel).map(([value, label]) => ({ value, label }))}
              projects={projectOpts}
              listings={listings.map((l) => ({ value: l.id, label: `${l.titleAr} · ${l.referenceCode}` }))}
              canTrack={manager}
            />
            {!lead.stage.isLost && <LostDialog leadId={lead.id} />}
            {!lead.respondedAt && !lead.closedAt && (
              <ActionForm action={markResponded}>
                {hidden}
                <SubmitButton pendingLabel="جارٍ التسجيل…">
                  <CheckCircle2 className="size-4" /> تم التواصل
                </SubmitButton>
              </ActionForm>
            )}
          </>
        }
      />

      {sp.e === "sale" && (
        <p role="alert" className="mb-5 flex items-center gap-2 rounded-m bg-flag/[0.07] px-4 py-3 text-body text-flag">
          <AlertTriangle className="size-4 shrink-0" /> لا يمكن حذف طلب له بيع مؤكَّد لدى المالية.
        </p>
      )}
      {bounced && (
        <div role="status" className="mb-5 flex items-start gap-3 rounded-m bg-flag/[0.07] px-4 py-3 ring-1 ring-inset ring-flag/20">
          <Repeat className="mt-0.5 size-4 shrink-0 text-flag" />
          <div>
            <p className="font-medium text-flag">حُوّل هذا الطلب <Num>{lead.reassignmentCount}</Num> مرات</p>
            <p className="text-caption text-slate">لم يرد عليه أحد ضمن المهلة أكثر من مرة. راجع الإسناد أو تواصل مع العميل بنفسك.</p>
          </div>
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <Card title="تسجيل نشاط">
            <ActivityLogForm leadId={lead.id} />
          </Card>

          <Card title="سجل المتابعة" actions={<span className="text-caption text-slate"><Num>{lead.activities.length}</Num> نشاط</span>}>
            <Timeline
              items={lead.activities}
              actions={(a) => {
                const act = lead.activities.find((x) => x.id === a.id)!;
                const mine = act.authorId === user.id || manager;
                if (!mine) return null;
                const canDelete = !PROTECTED.includes(act.type);
                if (!act.dueAt && !canDelete) return null;
                return <ActivityControls id={act.id} dueAt={act.dueAt?.toISOString() ?? null} isDone={act.isDone} canDelete={canDelete} />;
              }}
            />
          </Card>
        </div>

        <aside className="space-y-6">
          <Card title="المرحلة والإسناد">
            <ActionForm action={setStage}>
              {hidden}
              <Field label="المرحلة">
                <div className="flex gap-2">
                  <Select name="stageId" defaultValue={lead.stageId} options={stages.filter((s) => !s.isLost || s.id === lead.stageId).map((s) => ({ value: s.id, label: s.name }))} />
                  <SubmitButton variant="secondary">نقل</SubmitButton>
                </div>
              </Field>
            </ActionForm>
            {manager ? (
              <ActionForm action={reassignLeadAction} className="mt-4">
                {hidden}
                <Field label="إعادة الإسناد" hint="يبدأ مؤقت الرد من جديد ويُبلَّغ الموظف الجديد">
                  <div className="flex gap-2">
                    <Select name="agentId" defaultValue="auto" options={[{ value: "auto", label: "التالي في الدور (تلقائي)" }, ...eligible.map((u) => ({ value: u.id, label: u.name }))]} />
                    <SubmitButton variant="secondary">إسناد</SubmitButton>
                  </div>
                </Field>
              </ActionForm>
            ) : (
              <div className="mt-4 flex items-center gap-2 text-caption text-slate">
                <Avatar name={lead.agent?.name ?? "؟"} size="sm" /> مسند إليك
              </div>
            )}
            <ActionForm action={setLeadProject} className="mt-4">
              {hidden}
              <Field label="المشروع">
                <div className="flex gap-2">
                  <Select name="projectId" defaultValue={lead.projectId ?? ""} placeholder="اختر المشروع" options={projectOpts} />
                  <SubmitButton variant="secondary">تغيير</SubmitButton>
                </div>
              </Field>
            </ActionForm>
          </Card>

          <Card title="تفاصيل الطلب" bodyClassName="p-0">
            <dl className="divide-y divide-line text-caption">
              <Fact label="المصدر"><Badge tone={lead.source === "LISTING" ? "petrol" : "neutral"}>{sourceLabel[lead.source]}</Badge>{lead.channel && <span className="ms-2 text-slate">{channelLabel[lead.channel]}</span>}</Fact>
              <Fact label="الغرض">{purposeLabel[lead.purpose]}</Fact>
              {lead.interest && <Fact label="الاهتمام"><span className="whitespace-pre-line">{lead.interest}</span></Fact>}
              <Fact label="الميزانية">{lead.budgetIqd ? <Num>{fmtIqd(lead.budgetIqd)}</Num> : <span className="text-slate">غير محددة</span>}</Fact>
              <Fact label="قيمة الصفقة">{lead.valueIqd ? <><Num>{fmtIqd(lead.valueIqd)}</Num>{lead.track === "RENT" && <span className="text-slate"> شهرياً</span>}</> : <span className="text-slate">غير محددة</span>}</Fact>
              {lead.listing && (
                <Fact label="الإعلان">
                  <span className="block truncate">{lead.listing.titleAr}</span>
                  <Num className="text-micro text-slate">{lead.listing.referenceCode}</Num>
                </Fact>
              )}
              <Fact label="المشروع">{lead.project ? `${lead.project.nameAr} · ${lead.project.districtAr}` : <span className="text-flag">بلا مشروع</span>}</Fact>
              <Fact label="مهلة الرد">{effectiveSla === 0 ? "بلا مؤقت" : <><Num>{effectiveSla}</Num> دقيقة{lead.slaMinutes == null && <span className="text-slate"> (افتراضي)</span>}</>}</Fact>
              <Fact label="تاريخ الطلب"><Num>{fmtDateTime(lead.createdAt)}</Num></Fact>
              <Fact label="وقت الرد">{lead.responseTimeSeconds != null ? <Num>{fmtDuration(lead.responseTimeSeconds)}</Num> : <span className="text-slate">لم يُسجَّل بعد</span>}</Fact>
              {lead.closedAt && <Fact label="أُغلق في"><Num>{fmtDate(lead.closedAt)}</Num></Fact>}
              {lead.lostReason && lead.stage.isLost && <Fact label="سبب الخسارة"><span className="text-flag">{lead.lostReason}</span></Fact>}
            </dl>
            <div className="space-y-1 border-t border-line p-3">
              <Link href={`/app/clients/${lead.clientId}`} className="flex items-center gap-2 rounded-s px-2 py-2 text-body text-ink hover:bg-paper">
                <UserRound className="size-4 text-slate" /> ملف العميل
                <ArrowLeft className="ms-auto size-4 text-slate" />
              </Link>
              {lead.sale &&
                (isFinance(user.role) ? (
                  <Link href={`/app/sales/${lead.sale.id}`} className="flex items-center gap-2 rounded-s px-2 py-2 text-body text-ink hover:bg-paper">
                    <HandCoins className="size-4 text-slate" />
                    {lead.sale.status === "DRAFT" ? "مسودة البيع" : <>البيع <Num>{lead.sale.refNo}</Num></>}
                    {lead.sale.status === "DRAFT" && <Badge tone="warn">بانتظار المحاسب</Badge>}
                    <ArrowLeft className="ms-auto size-4 text-slate" />
                  </Link>
                ) : (
                  <p className="flex items-center gap-2 px-2 py-2 text-caption text-slate">
                    <HandCoins className="size-4" /> {lead.sale.status === "DRAFT" ? "أُرسلت مسودة البيع إلى المحاسب" : "البيع مؤكَّد لدى المالية"}
                  </p>
                ))}
            </div>
          </Card>

          <Card title="سجل الإسناد" bodyClassName="p-0">
            {lead.reassignments.length === 0 ? (
              <EmptyState icon={Repeat} title="لم يُسند بعد" description="يظهر هنا كل تحويل للطلب بين الموظفين." />
            ) : (
              <ul className="divide-y divide-line">
                {lead.reassignments.map((r) => (
                  <li key={r.id} className="px-5 py-2.5 text-caption">
                    <p className="text-ink">
                      {r.fromUser ? <>{r.fromUser.name} ← </> : null}
                      <span className="font-medium">{r.toUser?.name ?? "محذوف"}</span>
                    </p>
                    <p className="text-slate">
                      <Badge tone={r.reason === "SLA_TIMEOUT" ? "flag" : "neutral"}>{reasonLabel[r.reason]}</Badge> <Num className="ms-1">{fmtDateTime(r.createdAt)}</Num>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {manager && (
            <div className="flex justify-end">
              <ConfirmButton action={deleteLead} fields={{ leadId: lead.id }} confirm="حذف الطلب وكل نشاطاته نهائياً؟ لا يمكن التراجع.">
                <Trash2 className="size-3.5" /> حذف الطلب
              </ConfirmButton>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[96px_1fr] items-center gap-3 px-5 py-2.5">
      <dt className="text-slate">{label}</dt>
      <dd className="min-w-0 text-ink">{children}</dd>
    </div>
  );
}
