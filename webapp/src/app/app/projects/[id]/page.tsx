import Link from "next/link";
import { notFound } from "next/navigation";
import { Building2, CalendarRange, LayoutGrid, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, FINANCE } from "@/lib/session";
import { fmtCompact, fmtNum, fmtUsd, num } from "@/lib/money";
import { Badge, EmptyState, Num, PageHeader, Stat, Table, Tabs, Td, Th, btn, cx } from "@/components/ui";
import { ConfirmButton } from "@/components/client";
import { BuildingDialog, PlanDialog, ProjectDialog, UnitDialog, UnitStatusSelect } from "../dialogs";
import { projectStatusLabel } from "../labels";
import { deleteBuilding, deletePlan, deleteUnit } from "../actions";

const fmtPrice = (v: unknown, cur: string) => (cur === "USD" ? fmtUsd(v) : `${fmtNum(v)} د.ع`);

export default async function ProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const user = await requireAgency(FINANCE);
  const { id } = await params;
  const tab = (await searchParams).tab === "buildings" ? "buildings" : (await searchParams).tab === "plans" ? "plans" : "units";
  const project = await prisma.project.findFirst({
    where: { id, agencyId: user.agencyId },
    include: {
      developer: true,
      buildings: { orderBy: [{ sortOrder: "asc" }, { nameAr: "asc" }], include: { _count: { select: { units: true } } } },
      paymentPlans: { orderBy: { nameAr: "asc" }, include: { _count: { select: { units: true } } } },
      units: {
        orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
        include: {
          building: { select: { nameAr: true } },
          paymentPlan: { select: { nameAr: true } },
          sales: { select: { id: true, refNo: true, status: true, customer: { select: { name: true } } } },
        },
      },
    },
  });
  if (!project) notFound();
  const [developers, districts, salesAgg] = await Promise.all([
    prisma.developer.findMany({ where: { agencyId: user.agencyId, OR: [{ isActive: true }, { id: project.developerId }] }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.district.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { nameAr: true } }),
    prisma.sale.aggregate({ where: { agencyId: user.agencyId, projectId: id, status: "CONFIRMED" }, _sum: { totalPriceIqd: true, netCommissionIqd: true }, _count: true }),
  ]);
  const units = project.units.map((u) => {
    const sold = u.sales.find((s) => s.status === "CONFIRMED");
    return { ...u, sold, shown: sold ? "SOLD" : u.status === "RESERVED" ? "RESERVED" : "AVAILABLE" };
  });
  const avail = units.filter((u) => u.shown === "AVAILABLE");
  const buildingOpts = project.buildings.map((b) => ({ id: b.id, name: b.nameAr }));
  const planOpts = project.paymentPlans.map((p) => ({ id: p.id, name: p.nameAr }));
  const unitDialog = <UnitDialog projectId={project.id} buildings={buildingOpts} plans={planOpts} />;
  const base = `/app/projects/${project.id}`;

  return (
    <>
      <PageHeader
        back={{ href: "/app/projects", label: "المشاريع والمطوّرون" }}
        title={<span className="flex items-center gap-3">{project.nameAr}<Badge tone={project.status === "READY" ? "gain" : "petrol"}>{projectStatusLabel[project.status]}</Badge>{!project.isActive && <Badge>متوقف</Badge>}</span>}
        description={<><Link href={`/app/developers/${project.developerId}`} className="hover:text-petrol hover:underline">{project.developer.name}</Link> · {project.districtAr} · عمولة افتراضية <Num>{num(project.defaultCommissionPct)}%</Num></>}
        actions={
          <>
            <ProjectDialog
              labelled
              developers={developers}
              districts={districts.map((d) => d.nameAr)}
              project={{ id: project.id, developerId: project.developerId, nameAr: project.nameAr, districtAr: project.districtAr, defaultCommissionPct: num(project.defaultCommissionPct), isActive: project.isActive, status: project.status, imageUrl: project.imageUrl }}
            />
            {tab === "buildings" ? <BuildingDialog projectId={project.id} /> : tab === "plans" ? <PlanDialog projectId={project.id} /> : unitDialog}
          </>
        }
      />
      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="الوحدات" value={<Num>{units.length}</Num>} hint={<><Num>{avail.length}</Num> متاحة · <Num>{units.filter((u) => u.sold).length}</Num> مُباعة</>} />
        <Stat label="قيمة المتاح (د.ع)" value={fmtCompact(avail.filter((u) => u.priceCurrency === "IQD").reduce((t, u) => t + num(u.priceIqd), 0))} hint="مجموع أسعار الوحدات المتاحة بالدينار" />
        <Stat label="مبيعات مؤكدة" value={<Num>{salesAgg._count}</Num>} hint={<>بقيمة {fmtCompact(salesAgg._sum.totalPriceIqd)}</>} />
        <Stat label="صافي العمولة المحققة" value={fmtCompact(salesAgg._sum.netCommissionIqd)} />
      </div>

      <Tabs
        active={tab}
        items={[
          { key: "units", label: "الوحدات", href: base, count: units.length },
          { key: "buildings", label: "المباني", href: `${base}?tab=buildings`, count: project.buildings.length },
          { key: "plans", label: "خطط الدفع", href: `${base}?tab=plans`, count: project.paymentPlans.length },
        ]}
      />

      {tab === "units" &&
        (units.length === 0 ? (
          <div className="rounded-[16px] bg-surface ring-1 ring-line/80">
            <EmptyState icon={LayoutGrid} title="لا وحدات في هذا المشروع" description="أضف الوحدات بأسعارها ليختارها المحاسب عند تسجيل البيع ويُملأ السعر تلقائياً." action={unitDialog} />
          </div>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>الوحدة</Th>
                <Th>المبنى / الطابق</Th>
                <Th>النوع</Th>
                <Th className="!text-end">المساحة</Th>
                <Th className="!text-end">غرف / حمامات</Th>
                <Th className="!text-end">السعر</Th>
                <Th>خطة الدفع</Th>
                <Th>البيع</Th>
                <Th>الحالة</Th>
                <Th><span className="sr-only">إجراءات</span></Th>
              </tr>
            </thead>
            <tbody>
              {units.map((u) => (
                <tr key={u.id} className="hover:bg-paper/50">
                  <Td><Num className="font-medium text-ink">{u.code}</Num></Td>
                  <Td className="text-caption text-slate">{u.building?.nameAr ?? "—"} · طابق <Num>{u.floor}</Num></Td>
                  <Td className="text-caption text-slate">{u.propertyTypeAr ?? "—"}</Td>
                  <Td className="text-end"><Num>{u.areaSize}</Num> م²</Td>
                  <Td className="text-end"><Num>{u.bedrooms} / {u.bathrooms}</Num></Td>
                  <Td className="text-end">
                    <Num className="block font-medium text-ink">{fmtPrice(u.priceIqd, u.priceCurrency)}</Num>
                    <Num className="block text-micro text-slate">{fmtPrice(num(u.priceIqd) / u.areaSize, u.priceCurrency)} / م²</Num>
                  </Td>
                  <Td className="text-caption text-slate">{u.paymentPlan?.nameAr ?? "—"}</Td>
                  <Td>
                    {u.sold ? (
                      <Link href={`/app/sales/${u.sold.id}`} className="text-caption text-petrol hover:underline">
                        <Num className="font-medium">{u.sold.refNo}</Num> · {u.sold.customer.name}
                      </Link>
                    ) : u.sales.length ? (
                      <Link href={`/app/sales/${u.sales[0].id}`} className="text-caption text-slate hover:underline">مسودة بيع</Link>
                    ) : (
                      <span className="text-caption text-slate">—</span>
                    )}
                  </Td>
                  <Td>{u.sold ? <Badge>مُباعة</Badge> : <UnitStatusSelect unitId={u.id} status={u.status} />}</Td>
                  <Td>
                    <div className="flex items-center justify-end">
                      {!u.sold && (
                        <UnitDialog
                          projectId={project.id}
                          buildings={buildingOpts}
                          plans={planOpts}
                          unit={{
                            id: u.id, code: u.code, buildingId: u.buildingId, paymentPlanId: u.paymentPlanId, floor: u.floor, propertyTypeAr: u.propertyTypeAr,
                            areaSize: u.areaSize, bedrooms: u.bedrooms, bathrooms: u.bathrooms, price: num(u.priceIqd), priceCurrency: u.priceCurrency, status: u.status,
                          }}
                        />
                      )}
                      {u.sales.length === 0 ? (
                        <ConfirmButton action={deleteUnit} fields={{ id: u.id }} variant="ghost" confirm={`حذف الوحدة ${u.code}؟`}>
                          <Trash2 className="size-4" aria-label={`حذف ${u.code}`} />
                        </ConfirmButton>
                      ) : (
                        <span title="الوحدة مرتبطة ببيع ولا يمكن حذفها" className={cx(btn("ghost", "sm"), "cursor-not-allowed opacity-40")}>
                          <Trash2 className="size-4" aria-label="الحذف غير متاح" />
                        </span>
                      )}
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ))}

      {tab === "buildings" &&
        (project.buildings.length === 0 ? (
          <div className="rounded-[16px] bg-surface ring-1 ring-line/80">
            <EmptyState icon={Building2} title="لا مبانٍ بعد" description="قسّم المشروع إلى مبانٍ أو أبراج لتنظيم الوحدات حسب المبنى والطابق." action={<BuildingDialog projectId={project.id} />} />
          </div>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>الترتيب</Th>
                <Th>المبنى</Th>
                <Th className="!text-end">الطوابق</Th>
                <Th className="!text-end">الوحدات</Th>
                <Th><span className="sr-only">إجراءات</span></Th>
              </tr>
            </thead>
            <tbody>
              {project.buildings.map((b) => (
                <tr key={b.id} className="hover:bg-paper/50">
                  <Td><Num className="text-slate">{b.sortOrder}</Num></Td>
                  <Td className="font-medium text-ink">{b.nameAr}</Td>
                  <Td className="text-end"><Num>{b.floors ?? "—"}</Num></Td>
                  <Td className="text-end"><Num>{b._count.units}</Num></Td>
                  <Td>
                    <div className="flex items-center justify-end">
                      <BuildingDialog projectId={project.id} building={{ id: b.id, nameAr: b.nameAr, floors: b.floors, sortOrder: b.sortOrder }} />
                      {b._count.units === 0 ? (
                        <ConfirmButton action={deleteBuilding} fields={{ id: b.id }} variant="ghost" confirm={`حذف المبنى «${b.nameAr}»؟`}>
                          <Trash2 className="size-4" aria-label={`حذف ${b.nameAr}`} />
                        </ConfirmButton>
                      ) : (
                        <span title="انقل وحدات المبنى أو احذفها أولاً" className={cx(btn("ghost", "sm"), "cursor-not-allowed opacity-40")}>
                          <Trash2 className="size-4" aria-label="الحذف غير متاح" />
                        </span>
                      )}
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ))}

      {tab === "plans" &&
        (project.paymentPlans.length === 0 ? (
          <div className="rounded-[16px] bg-surface ring-1 ring-line/80">
            <EmptyState icon={CalendarRange} title="لا خطط دفع" description="أضف خطط التقسيط التي يعرضها المطوّر (المقدمة وعدد الأشهر) لربطها بالوحدات." action={<PlanDialog projectId={project.id} />} />
          </div>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>الخطة</Th>
                <Th className="!text-end">المقدمة</Th>
                <Th className="!text-end">عدد الأشهر</Th>
                <Th>ملاحظة</Th>
                <Th className="!text-end">الوحدات</Th>
                <Th><span className="sr-only">إجراءات</span></Th>
              </tr>
            </thead>
            <tbody>
              {project.paymentPlans.map((p) => (
                <tr key={p.id} className="hover:bg-paper/50">
                  <Td className="font-medium text-ink">{p.nameAr}</Td>
                  <Td className="text-end"><Num>{p.downPaymentPct}%</Num></Td>
                  <Td className="text-end"><Num>{p.months}</Num></Td>
                  <Td className="max-w-72 truncate text-caption text-slate">{p.noteAr ?? "—"}</Td>
                  <Td className="text-end"><Num>{p._count.units}</Num></Td>
                  <Td>
                    <div className="flex items-center justify-end">
                      <PlanDialog projectId={project.id} plan={{ id: p.id, nameAr: p.nameAr, downPaymentPct: p.downPaymentPct, months: p.months, noteAr: p.noteAr }} />
                      <ConfirmButton action={deletePlan} fields={{ id: p.id }} variant="ghost" confirm={`حذف خطة «${p.nameAr}»؟ الوحدات المرتبطة بها تبقى بدون خطة.`}>
                        <Trash2 className="size-4" aria-label={`حذف ${p.nameAr}`} />
                      </ConfirmButton>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ))}
    </>
  );
}
