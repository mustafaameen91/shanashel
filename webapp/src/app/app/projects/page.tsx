import Link from "next/link";
import { Building, ImageIcon, Landmark, Phone, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, FINANCE, isManager } from "@/lib/session";
import { num } from "@/lib/money";
import { fmtPhone } from "@/lib/format";
import { Badge, Card, EmptyState, LinkButton, Num, PageHeader, Table, Td, Th, btn, cx } from "@/components/ui";
import { ConfirmButton } from "@/components/client";
import { DeveloperDialog } from "../developers/DeveloperDialog";
import { ProjectDialog } from "./dialogs";
import { projectStatusLabel } from "./labels";
import { deleteProject } from "./actions";

export default async function ProjectsPage() {
  const user = await requireAgency(FINANCE);
  const a = user.agencyId;
  const [projects, developers, districts] = await Promise.all([
    prisma.project.findMany({
      where: { agencyId: a },
      orderBy: [{ isActive: "desc" }, { nameAr: "asc" }],
      include: {
        developer: { select: { name: true } },
        units: { select: { status: true, _count: { select: { sales: { where: { status: "CONFIRMED" } } } } } },
        _count: { select: { sales: { where: { status: "CONFIRMED" } }, leads: true, cashEntries: true } },
      },
    }),
    prisma.developer.findMany({
      where: { agencyId: a },
      orderBy: { name: "asc" },
      include: { _count: { select: { projects: { where: { agencyId: a } } } } },
    }),
    prisma.district.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { nameAr: true } }),
  ]);
  const devOpts = developers.filter((d) => d.isActive).map((d) => ({ id: d.id, name: d.name }));
  const manager = isManager(user.role);
  const districtNames = districts.map((d) => d.nameAr);
  // SOLD is derived from a confirmed sale on the unit, never from the stored status alone.
  const statusOf = (u: { status: string; _count: { sales: number } }) => (u._count.sales > 0 ? "SOLD" : u.status === "RESERVED" ? "RESERVED" : "AVAILABLE");
  const count = (units: { status: string; _count: { sales: number } }[], s: string) => units.filter((u) => statusOf(u) === s).length;

  return (
    <>
      <PageHeader
        title="المشاريع والمطوّرون"
        description="المشاريع التي تسوّقها الشركة، وحداتها وأسعارها، ونسبة العمولة المتفق عليها مع كل مطوّر."
        actions={<><DeveloperDialog /><ProjectDialog developers={devOpts} districts={districtNames} /></>}
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        {projects.length === 0 ? (
          <div className="rounded-m border border-line bg-surface">
            <EmptyState
              icon={Building}
              title="لا مشاريع بعد"
              description={developers.length ? "أضف أول مشروع لتسجيل وحداته وربط المبيعات به." : "ابدأ بإضافة المطوّر، ثم أضف مشاريعه ووحداتها."}
              action={developers.length ? <ProjectDialog developers={devOpts} districts={districtNames} /> : <DeveloperDialog />}
            />
          </div>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>المشروع</Th>
                <Th>الحالة</Th>
                <Th>المطوّر</Th>
                <Th>المنطقة</Th>
                <Th className="!text-end">العمولة</Th>
                <Th>الوحدات</Th>
                <Th className="!text-end">المبيعات</Th>
                <Th className="w-10"><span className="sr-only">إجراءات</span></Th>
              </tr>
            </thead>
            <tbody>
              {projects.map((p) => {
                const avail = count(p.units, "AVAILABLE"), reserved = count(p.units, "RESERVED"), sold = count(p.units, "SOLD");
                const total = p.units.length || 1;
                return (
                  <tr key={p.id} className="hover:bg-paper/50">
                    <Td>
                      <div className="flex items-center gap-3">
                        {p.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.imageUrl} alt="" className="h-9 w-12 shrink-0 rounded-s object-cover ring-1 ring-line" />
                        ) : (
                          <span className="grid h-9 w-12 shrink-0 place-items-center rounded-s bg-paper text-slate/60"><ImageIcon className="size-4" /></span>
                        )}
                        <Link href={`/app/projects/${p.id}`} className="whitespace-nowrap font-medium text-ink hover:text-petrol hover:underline">{p.nameAr}</Link>
                        {!p.isActive && <Badge>متوقف</Badge>}
                      </div>
                    </Td>
                    <Td><Badge tone={p.status === "READY" ? "gain" : "petrol"}>{projectStatusLabel[p.status]}</Badge></Td>
                    <Td><Link href={`/app/developers/${p.developerId}`} className="text-slate hover:text-petrol hover:underline">{p.developer.name}</Link></Td>
                    <Td className="text-slate">{p.districtAr}</Td>
                    <Td className="text-end"><Num className="font-medium text-ink">{num(p.defaultCommissionPct)}%</Num></Td>
                    <Td>
                      {p.units.length === 0 ? (
                        <span className="text-caption text-slate">لا وحدات</span>
                      ) : (
                        <div className="min-w-44">
                          <div className="flex h-1.5 overflow-hidden rounded-full bg-paper">
                            <div className="bg-slate/50" style={{ width: `${(sold / total) * 100}%` }} />
                            <div className="bg-petrol" style={{ width: `${(reserved / total) * 100}%` }} />
                            <div className="bg-gain" style={{ width: `${(avail / total) * 100}%` }} />
                          </div>
                          <p className="mt-1 text-micro text-slate">
                            <Num className="text-gain">{avail}</Num> متاحة · <Num className="text-petrol">{reserved}</Num> محجوزة · <Num>{sold}</Num> مُباعة
                          </p>
                        </div>
                      )}
                    </Td>
                    <Td className="text-end"><Num className="text-ink">{p._count.sales}</Num></Td>
                    <Td>
                      <div className="flex items-center">
                        <ProjectDialog
                          developers={devOpts}
                          districts={districtNames}
                          project={{ id: p.id, developerId: p.developerId, nameAr: p.nameAr, districtAr: p.districtAr, defaultCommissionPct: num(p.defaultCommissionPct), isActive: p.isActive, status: p.status, imageUrl: p.imageUrl }}
                        />
                        {manager && (p.units.length + p._count.sales + p._count.leads + p._count.cashEntries === 0 ? (
                          <ConfirmButton action={deleteProject} fields={{ id: p.id }} variant="ghost" confirm={`حذف مشروع «${p.nameAr}» نهائياً؟`}>
                            <Trash2 className="size-4" aria-label={`حذف ${p.nameAr}`} />
                          </ConfirmButton>
                        ) : (
                          <span title="لا يمكن حذف مشروع له وحدات أو مبيعات أو طلبات أو حركات صندوق. أوقفه بدلاً من ذلك." className={cx(btn("ghost", "sm"), "cursor-not-allowed opacity-40")}>
                            <Trash2 className="size-4" aria-label="الحذف غير متاح" />
                          </span>
                        ))}
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}

        <Card title="المطوّرون" actions={<LinkButton href="/app/developers" variant="ghost" size="sm">إدارة المطوّرين</LinkButton>} bodyClassName="p-0">
          {developers.length === 0 ? (
            <EmptyState icon={Landmark} title="لا مطوّرين" description="أضف الشركات المطوّرة التي تتعامل معها." />
          ) : (
            <ul className="divide-y divide-line">
              {developers.map((d) => (
                <li key={d.id} className="px-5 py-3">
                  <Link href={`/app/developers/${d.id}`} className="font-medium text-ink hover:text-petrol hover:underline">{d.name}</Link>
                  {!d.isActive && <Badge className="ms-2">متوقف</Badge>}
                  <p className="mt-0.5 flex items-center gap-3 text-caption text-slate">
                    <span><Num>{d._count.projects}</Num> مشروع</span>
                    {d.phone && <span className="flex items-center gap-1"><Phone className="size-3" /><Num>{fmtPhone(d.phone)}</Num></span>}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
