import { Building, Power, Search, Star, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, MANAGERS } from "@/lib/session";
import { Badge, Card, EmptyState, Input, LinkButton, Num, Table, Td, Th, btn, cx } from "@/components/ui";
import { ConfirmButton } from "@/components/client";
import { metaStatus } from "@/app/api/_lib/meta";
import { BackfillButton } from "../meta/MetaControls";
import { ProjectDialog } from "./ProjectDialog";
import { deleteSettingsProject, setMetaDefault, toggleSettingsProject } from "./actions";

export default async function ProjectsSettingsPage({ searchParams }: PageProps<"/app/settings/projects">) {
  const user = await requireAgency(MANAGERS);
  const a = user.agencyId;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const [projects, developers, total] = await Promise.all([
    prisma.project.findMany({
      where: { agencyId: a, ...(q ? { OR: [{ nameAr: { contains: q } }, { developer: { name: { contains: q } } }] } : {}) },
      orderBy: [{ isActive: "desc" }, { nameAr: "asc" }],
      include: {
        developer: { select: { id: true, name: true } },
        _count: { select: { leads: true, sales: true, units: true, cashEntries: true } },
      },
    }),
    prisma.developer.findMany({ where: { agencyId: a }, orderBy: { name: "asc" }, select: { id: true, name: true, isActive: true } }),
    prisma.project.count({ where: { agencyId: a } }),
  ]);
  const devOptions = developers.filter((d) => d.isActive).map((d) => ({ value: d.id, label: d.name }));
  const metaDefault = projects.find((p) => p.isMetaDefault);
  const meta = metaStatus(user.agency.slug);

  return (
    <div className="max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-body text-slate">كل طلب جديد يُربط بمشروع. أضف المشاريع وعدّلها وأوقفها من هنا، والنجمة تحدد المشروع الافتراضي لطلبات إعلانات ميتا.</p>
        <div className="flex flex-wrap gap-2">
          {meta.usable && <BackfillButton />}
          {devOptions.length > 0 && <ProjectDialog developers={devOptions} />}
        </div>
      </div>

      {!devOptions.length && (
        <Card>
          <EmptyState
            icon={Building}
            title="أضف مطوّراً أولاً"
            description="كل مشروع يتبع مطوّراً عقارياً. أضف المطوّر من صفحة المطوّرين والمشاريع ثم ارجع إلى هنا."
            action={<LinkButton href="/app/projects">المطوّرون والمشاريع</LinkButton>}
          />
        </Card>
      )}

      {total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <form className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate" />
            <Input name="q" defaultValue={q} placeholder="ابحث عن مشروع أو مطوّر" aria-label="بحث في المشاريع" className="ps-9" />
          </form>
          <p className="flex items-center gap-1.5 text-caption text-slate">
            <Star className={cx("size-4", metaDefault ? "fill-petrol text-petrol" : "text-slate/60")} />
            {metaDefault ? <>افتراضي ميتا: <span className="font-medium text-ink">{metaDefault.nameAr}</span></> : "لم يُحدَّد مشروع افتراضي لميتا"}
          </p>
        </div>
      )}

      {projects.length ? (
        <Table>
          <thead>
            <tr>
              <Th className="w-12"><span className="sr-only">افتراضي ميتا</span></Th>
              <Th>المشروع</Th>
              <Th>المطوّر</Th>
              <Th>الطلبات</Th>
              <Th>الحالة</Th>
              <Th><span className="sr-only">إجراءات</span></Th>
            </tr>
          </thead>
          <tbody>
            {projects.map((p) => {
              const c = p._count;
              const inUse = c.leads + c.sales + c.units + c.cashEntries > 0;
              return (
                <tr key={p.id} className={cx(!p.isActive && "text-slate")}>
                  <Td>
                    <form action={setMetaDefault}>
                      <input type="hidden" name="id" value={p.isMetaDefault ? "" : p.id} />
                      <button
                        disabled={!p.isActive}
                        className={cx(btn("ghost", "sm"), "px-1.5")}
                        aria-label={p.isMetaDefault ? "إلغاء الافتراضي لميتا" : "تعيين كمشروع افتراضي لميتا"}
                        title={p.isMetaDefault ? "إلغاء الافتراضي لميتا" : "تعيين كمشروع افتراضي لميتا"}
                      >
                        <Star className={cx("size-4", p.isMetaDefault ? "fill-petrol text-petrol" : "text-slate/60")} />
                      </button>
                    </form>
                  </Td>
                  <Td>
                    <p className="font-medium text-ink">{p.nameAr}</p>
                    {p.districtAr && <p className="text-caption text-slate">{p.districtAr}</p>}
                  </Td>
                  <Td>{p.developer.name}</Td>
                  <Td><Num>{c.leads}</Num></Td>
                  <Td>{p.isActive ? <Badge tone="gain">نشط</Badge> : <Badge>متوقف</Badge>}</Td>
                  <Td>
                    <div className="flex items-center justify-end gap-1">
                      <ProjectDialog
                        project={{ id: p.id, nameAr: p.nameAr, developerId: p.developer.id, districtAr: p.districtAr }}
                        developers={developers.filter((d) => d.isActive || d.id === p.developer.id).map((d) => ({ value: d.id, label: d.name }))}
                      />
                      <form action={toggleSettingsProject}>
                        <input type="hidden" name="id" value={p.id} />
                        <button className={btn("ghost", "sm")} title={p.isActive ? "إيقاف" : "تفعيل"}>
                          <Power className="size-4" /> {p.isActive ? "إيقاف" : "تفعيل"}
                        </button>
                      </form>
                      {inUse ? (
                        <span className="px-2 text-micro text-slate" title="المشروع مستخدم في طلبات أو مبيعات أو وحدات، أوقفه بدلاً من حذفه">مستخدم</span>
                      ) : (
                        <ConfirmButton action={deleteSettingsProject} confirm={`حذف المشروع «${p.nameAr}»؟`} fields={{ id: p.id }}>
                          <Trash2 className="size-4" /> حذف
                        </ConfirmButton>
                      )}
                    </div>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      ) : (
        devOptions.length > 0 && (
          <Card>
            <EmptyState
              icon={Building}
              title={q ? "لا توجد مشاريع مطابقة" : "لا توجد مشاريع بعد"}
              description={q ? "جرّب اسماً آخر أو امسح البحث." : "أضف أول مشروع لتربط به الطلبات الجديدة."}
              action={q ? <LinkButton href="/app/settings/projects" variant="secondary">مسح البحث</LinkButton> : <ProjectDialog developers={devOptions} />}
            />
          </Card>
        )
      )}
    </div>
  );
}
