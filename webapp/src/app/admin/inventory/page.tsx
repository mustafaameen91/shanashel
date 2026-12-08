import Link from "next/link";
import { Boxes, Building2, X } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { fmtIqd, fmtUsd } from "@/lib/money";
import { Badge, Card, EmptyState, Num, PageHeader, Select, Table, Td, Th, btn, cx } from "@/components/ui";

const PAGE = 50;
const unitStatus: Record<string, { label: string; tone: "gain" | "warn" | "ink" }> = {
  AVAILABLE: { label: "متاحة", tone: "gain" },
  RESERVED: { label: "محجوزة", tone: "warn" },
  SOLD: { label: "مُباعة", tone: "ink" },
};
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function InventoryPage({ searchParams }: PageProps<"/admin/inventory">) {
  await requireAdmin();
  const sp = await searchParams;
  const agencyId = one(sp.agency);
  const projectId = one(sp.project);
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const where: Prisma.ProjectWhereInput = agencyId ? { agencyId } : {};

  const [agencies, total, projects, unitGroups, selected] = await Promise.all([
    prisma.agency.findMany({ where: { projects: { some: {} } }, orderBy: { nameAr: "asc" }, select: { id: true, nameAr: true } }),
    prisma.project.count({ where }),
    prisma.project.findMany({
      where,
      orderBy: [{ developer: { name: "asc" } }, { nameAr: "asc" }],
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: { developer: { select: { name: true } }, agency: { select: { id: true, nameAr: true } }, _count: { select: { units: true, buildings: true } } },
    }),
    prisma.unit.groupBy({ by: ["projectId", "status"], where: { project: where }, _count: true }),
    projectId
      ? prisma.project.findUnique({
          where: { id: projectId },
          include: {
            developer: { select: { name: true } },
            agency: { select: { nameAr: true } },
            buildings: { orderBy: { sortOrder: "asc" }, include: { _count: { select: { units: true } } } },
            // shortcut: caps at 500 units per project; paginate if a project ever exceeds that.
            units: { orderBy: [{ sortOrder: "asc" }, { code: "asc" }], take: 500, include: { building: { select: { nameAr: true } } } },
          },
        })
      : null,
  ]);
  const count = (pid: string, status?: string) => unitGroups.filter((g) => g.projectId === pid && (!status || g.status === status)).reduce((n, g) => n + g._count, 0);
  const href = (p: Record<string, string>) => `/admin/inventory?${new URLSearchParams({ ...(agencyId ? { agency: agencyId } : {}), ...(page > 1 ? { page: String(page) } : {}), ...p })}`;
  const pages = Math.ceil(total / PAGE);

  return (
    <>
      <PageHeader title="مخزون المشاريع" description="عرض للقراءة فقط لمطوّري ومشاريع ووحدات كل الشركات. التعديل يتم من حساب الشركة." />

      <form className="mb-5 flex flex-wrap items-end gap-2 rounded-m border border-line bg-surface p-3">
        <div className="w-72">
          <Select name="agency" defaultValue={agencyId} placeholder="كل الشركات" aria-label="الشركة" options={agencies.map((a) => ({ value: a.id, label: a.nameAr }))} />
        </div>
        <button className={btn("secondary")}>تطبيق</button>
        {agencyId && <Link href="/admin/inventory" className={btn("ghost")}><X className="size-4" /> مسح</Link>}
      </form>

      {selected && (
        <Card
          className="mb-6"
          title={<span className="flex flex-wrap items-center gap-2">{selected.nameAr} <span className="text-caption font-normal text-slate">{selected.developer.name} · {selected.agency.nameAr} · {selected.districtAr}</span></span>}
          actions={<Link href={href({})} className={btn("ghost", "sm")}><X className="size-4" /> إغلاق</Link>}
          bodyClassName="p-0!"
        >
          <div className="flex flex-wrap gap-2 border-b border-line px-6 py-3">
            {selected.buildings.length === 0 ? (
              <span className="text-caption text-slate">لا مبانٍ مسجّلة لهذا المشروع.</span>
            ) : (
              selected.buildings.map((b) => (
                <Badge key={b.id} tone="petrol">
                  <Building2 className="size-3.5" /> {b.nameAr} · <Num>{b.floors ?? "؟"}</Num> طابق · <Num>{b._count.units}</Num> وحدة
                </Badge>
              ))
            )}
          </div>
          {selected.units.length === 0 ? (
            <EmptyState icon={Boxes} title="لا وحدات في هذا المشروع" description="تضيف الشركة الوحدات من صفحة المشروع في حسابها." />
          ) : (
            <Table className="rounded-none ring-0">
              <thead>
                <tr><Th>الرمز</Th><Th>المبنى</Th><Th className="text-center">الطابق</Th><Th>النوع</Th><Th className="text-center">المساحة</Th><Th>السعر</Th><Th>الحالة</Th></tr>
              </thead>
              <tbody>
                {selected.units.map((u) => (
                  <tr key={u.id}>
                    <Td><Num className="font-medium">{u.code}</Num></Td>
                    <Td>{u.building?.nameAr ?? <span className="text-slate">—</span>}</Td>
                    <Td className="text-center"><Num>{u.floor}</Num></Td>
                    <Td>{u.propertyTypeAr ?? <span className="text-slate">—</span>}</Td>
                    <Td className="text-center"><Num>{u.areaSize}</Num> م²</Td>
                    <Td><Num>{u.priceCurrency === "USD" ? fmtUsd(u.priceIqd) : fmtIqd(u.priceIqd)}</Num></Td>
                    <Td><Badge tone={unitStatus[u.status]?.tone ?? "neutral"}>{unitStatus[u.status]?.label ?? u.status}</Badge></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      )}

      {projects.length === 0 ? (
        <div className="rounded-m border border-line bg-surface">
          <EmptyState icon={Boxes} title="لا مشاريع مسجّلة" description="عندما تضيف الشركات مطوّرين ومشاريع تظهر هنا." />
        </div>
      ) : (
        <>
          <Table>
            <thead>
              <tr><Th>المطوّر</Th><Th>المشروع</Th><Th>الشركة</Th><Th>الحالة</Th><Th className="text-center">المباني</Th><Th className="text-center">الوحدات</Th><Th className="text-center">متاحة</Th><Th className="text-center">مُباعة</Th></tr>
            </thead>
            <tbody>
              {projects.map((p) => (
                <tr key={p.id} className={cx("transition-colors hover:bg-paper/60", p.id === projectId && "bg-petrol/5")}>
                  <Td className="text-slate">{p.developer.name}</Td>
                  <Td>
                    <Link href={href({ project: p.id })} className="font-medium text-ink hover:text-petrol">{p.nameAr}</Link>
                    <p className="text-caption text-slate">{p.districtAr}</p>
                  </Td>
                  <Td><Link href={`/admin/agencies/${p.agency.id}`} className="text-caption text-petrol hover:underline">{p.agency.nameAr}</Link></Td>
                  <Td>
                    <Badge tone={p.status === "READY" ? "gain" : "neutral"}>{p.status === "READY" ? "جاهز" : "على الخارطة"}</Badge>
                    {!p.isActive && <Badge className="ms-1">معطّل</Badge>}
                  </Td>
                  <Td className="text-center"><Num>{p._count.buildings}</Num></Td>
                  <Td className="text-center"><Num>{p._count.units}</Num></Td>
                  <Td className="text-center"><Num>{count(p.id, "AVAILABLE")}</Num></Td>
                  <Td className="text-center"><Num>{count(p.id, "SOLD")}</Num></Td>
                </tr>
              ))}
            </tbody>
          </Table>
          {pages > 1 && (
            <nav className="mt-4 flex items-center justify-between text-caption text-slate">
              <span>صفحة <Num>{page}</Num> من <Num>{pages}</Num> · <Num>{total}</Num> مشروع</span>
              <span className="flex gap-2">
                {page > 1 && <Link href={href({ page: String(page - 1) })} className={btn("secondary", "sm")}>السابق</Link>}
                {page < pages && <Link href={href({ page: String(page + 1) })} className={btn("secondary", "sm")}>التالي</Link>}
              </span>
            </nav>
          )}
        </>
      )}
    </>
  );
}
