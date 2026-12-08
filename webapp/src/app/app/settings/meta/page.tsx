import Link from "next/link";
import { CircleCheck, CircleAlert, FileText } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, MANAGERS } from "@/lib/session";
import { CAN_WORK, canWorkTrack } from "@/lib/leads";
import { ago } from "@/lib/format";
import { roleLabel, trackLabel } from "@/lib/labels";
import { Badge, Card, EmptyState, Num, Table, Td, Th } from "@/components/ui";
import { metaStatus } from "@/app/api/_lib/meta";
import { BackfillButton, FormMapping, SyncButton } from "./MetaControls";

export default async function MetaSettingsPage() {
  const user = await requireAgency(MANAGERS);
  const a = user.agencyId;
  const status = metaStatus(user.agency.slug);
  const [forms, projects, people, metaLeads] = await Promise.all([
    prisma.metaForm.findMany({ where: { agencyId: a }, orderBy: [{ name: "asc" }, { createdAt: "asc" }] }),
    prisma.project.findMany({ where: { agencyId: a }, orderBy: { nameAr: "asc" }, select: { id: true, nameAr: true, isActive: true, isMetaDefault: true, developer: { select: { name: true } } } }),
    prisma.user.findMany({ where: { agencyId: a, ...CAN_WORK }, orderBy: { name: "asc" }, select: { id: true, name: true, role: true } }),
    prisma.lead.groupBy({ by: ["metaFormId"], where: { agencyId: a, source: "META_ADS" }, _count: { _all: true } }),
  ]);
  const def = projects.find((p) => p.isMetaDefault);
  const leadCount = new Map(metaLeads.map((r) => [r.metaFormId, r._count._all]));
  const agents = people.filter((p) => canWorkTrack(p.role, status.track)).map((p) => ({ value: p.id, label: `${p.name} · ${roleLabel[p.role]}` }));
  const projectOpts = projects.filter((p) => p.isActive).map((p) => ({ value: p.id, label: `${p.nameAr} · ${p.developer.name}` }));
  const defaultLabel = def ? `المشروع الافتراضي (${def.nameAr})` : "المشروع الافتراضي";
  const usable = status.usable;

  return (
    <div className="max-w-5xl space-y-6">
      <Card
        title="ربط إعلانات ميتا"
        actions={
          <div className="flex flex-wrap gap-2">
            <SyncButton disabled={!usable} />
            <BackfillButton disabled={!usable} />
          </div>
        }
      >
        <p className="mb-4 max-w-3xl text-body text-slate">
          اربط كل نموذج إعلان في فيسبوك وإنستغرام بموظف ومشروع. النماذج غير المربوطة توزَّع تلقائياً على الوكيل الأقل انشغالاً وتُسجَّل على المشروع الافتراضي.
        </p>
        {usable ? (
          <p className="flex items-center gap-2 text-body text-gain">
            <CircleCheck className="size-5 shrink-0" /> الربط مفعّل. الطلبات الجديدة تصل تلقائياً إلى مسار {trackLabel[status.track]}.
          </p>
        ) : (
          <div className="flex items-start gap-2 rounded-m bg-flag/[0.06] px-4 py-3 text-body text-flag">
            <CircleAlert className="mt-0.5 size-5 shrink-0" />
            <div>
              <p className="font-medium">{status.active ? "ربط ميتا على هذا الخادم مخصّص لشركة أخرى." : "ربط ميتا غير مفعّل على الخادم"}</p>
              {!status.active && (
                <p className="mt-1 text-caption text-ink/70">
                  يجب ضبط <Num>META_APP_SECRET</Num> و<Num>META_PAGE_ACCESS_TOKEN</Num> و<Num>META_COMPANY_SLUG</Num> في إعدادات الخادم. يمكنك تجهيز الربط هنا، لكن المزامنة والاستيراد لن يعملا حتى يتم ذلك.
                </p>
              )}
            </div>
          </div>
        )}
        <dl className="mt-5 grid gap-3 text-caption sm:grid-cols-3">
          <div className="rounded-m bg-paper px-4 py-3">
            <dt className="text-slate">رمز التحقق للويب هوك</dt>
            <dd className="mt-1 font-medium text-ink">{status.verifyTokenSet ? "مضبوط" : "غير مضبوط"}</dd>
          </div>
          <div className="rounded-m bg-paper px-4 py-3">
            <dt className="text-slate">الشركة المستقبِلة للطلبات</dt>
            <dd className="mt-1 font-medium text-ink">{status.webhookAgency ? "هذه الشركة" : status.slugSet ? "شركة أخرى" : "غير محددة"}</dd>
          </div>
          <div className="rounded-m bg-paper px-4 py-3">
            <dt className="text-slate">المشروع الافتراضي</dt>
            <dd className="mt-1 font-medium text-ink">
              {def ? def.nameAr : <Link href="/app/settings/projects" className="text-petrol underline">لم يُحدَّد، اختره من المشاريع</Link>}
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-micro text-slate">
          عنوان الويب هوك في إعدادات تطبيق ميتا: <Num>/api/meta/webhook</Num> على نطاق المنصة.
        </p>
      </Card>

      {forms.length ? (
        <Table>
          <thead>
            <tr>
              <Th>النموذج</Th>
              <Th>الطلبات</Th>
              <Th>الموظف والمشروع</Th>
              <Th>آخر تحديث</Th>
            </tr>
          </thead>
          <tbody>
            {forms.map((f) => (
              <tr key={f.id}>
                <Td>
                  <p className="font-medium text-ink">{f.name || "نموذج بلا اسم"}</p>
                  <Num className="text-micro text-slate">{f.id}</Num>
                </Td>
                <Td><Num>{leadCount.get(f.id) ?? 0}</Num></Td>
                <Td>
                  <div className="flex items-center gap-2">
                    <FormMapping id={f.id} assignedToId={f.assignedToId} projectId={f.projectId} agents={agents} projects={projectOpts} defaultLabel={defaultLabel} />
                    {!f.assignedToId && !f.projectId && <Badge>غير مربوط</Badge>}
                  </div>
                </Td>
                <Td className="text-caption text-slate">{ago(f.updatedAt)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <Card>
          <EmptyState
            icon={FileText}
            title="لا توجد نماذج بعد"
            description="اضغط «مزامنة النماذج» لجلبها من صفحتك، أو ستظهر تلقائياً عند وصول أول عميل."
            action={<SyncButton disabled={!usable} />}
          />
        </Card>
      )}
    </div>
  );
}
