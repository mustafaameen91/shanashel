import Link from "next/link";
import { notFound } from "next/navigation";
import { Building, LayoutGrid, Search } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, FINANCE } from "@/lib/session";
import { fmtCompact, fmtNum, fmtUsd, num, round2 } from "@/lib/money";
import { fmtPhone } from "@/lib/format";
import { Badge, EmptyState, Field, Input, Num, PageHeader, Select, Stat, Table, Tabs, Td, Th, btn } from "@/components/ui";
import { DeveloperDialog } from "../DeveloperDialog";

type Search = { tab?: string; project?: string; sold?: string; q?: string };

export default async function DeveloperPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  const user = await requireAgency(FINANCE);
  const a = user.agencyId;
  const { id } = await params;
  const sp = await searchParams;
  const tab = sp.tab === "units" ? "units" : "projects";
  const dev = await prisma.developer.findFirst({ where: { id, agencyId: a } });
  if (!dev) notFound();

  const projects = await prisma.project.findMany({
    where: { agencyId: a, developerId: id },
    orderBy: { nameAr: "asc" },
    include: { _count: { select: { units: true } } },
  });
  const projectIds = projects.map((p) => p.id);
  const sales = await prisma.sale.findMany({
    where: { agencyId: a, status: "CONFIRMED", projectId: { in: projectIds } },
    select: { projectId: true, totalPriceIqd: true, commissionIqd: true, adminFeeIqd: true, devCommissionStatus: true, receipts: { select: { amountIqd: true } } },
  });

  const per = new Map<string, { count: number; value: number; expected: number; received: number }>();
  const t = { count: 0, value: 0, commission: 0, expected: 0, received: 0, pending: 0 };
  for (const s of sales) {
    const expected = num(s.commissionIqd) - num(s.adminFeeIqd);
    const received = s.receipts.reduce((x, r) => x + num(r.amountIqd), 0);
    const p = per.get(s.projectId!) ?? { count: 0, value: 0, expected: 0, received: 0 };
    p.count += 1; p.value += num(s.totalPriceIqd); p.expected += expected; p.received += received;
    per.set(s.projectId!, p);
    t.count += 1; t.value += num(s.totalPriceIqd); t.commission += num(s.commissionIqd); t.expected += expected; t.received += received;
    if (s.devCommissionStatus !== "RECEIVED") t.pending += 1;
  }
  const outstanding = round2(t.expected - t.received);

  const projectFilter = projectIds.includes(sp.project ?? "") ? sp.project! : undefined;
  const q = sp.q?.trim().slice(0, 60) ?? "";
  const units =
    tab === "units"
      ? await prisma.unit.findMany({
          where: {
            projectId: projectFilter ?? { in: projectIds },
            ...(q ? { code: { contains: q } } : {}),
            ...(sp.sold === "1" ? { sales: { some: { status: "CONFIRMED" } } } : sp.sold === "0" ? { sales: { none: { status: "CONFIRMED" } } } : {}),
          },
          orderBy: [{ project: { nameAr: "asc" } }, { code: "asc" }],
          take: 500,
          include: {
            project: { select: { id: true, nameAr: true } },
            sales: { where: { status: "CONFIRMED" }, take: 1, select: { id: true, refNo: true, customer: { select: { name: true } } } },
          },
        })
      : [];
  const base = `/app/developers/${id}`;

  return (
    <>
      <PageHeader
        back={{ href: "/app/developers", label: "المطوّرون" }}
        title={<span className="flex items-center gap-3">{dev.name}{!dev.isActive && <Badge>متوقف</Badge>}</span>}
        description={dev.phone ? <Num>{fmtPhone(dev.phone)}</Num> : undefined}
        actions={<DeveloperDialog labelled developer={{ id: dev.id, name: dev.name, phone: dev.phone, isActive: dev.isActive }} />}
      />
      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="مبيعات مؤكدة" value={<Num>{t.count}</Num>} hint={<>بقيمة {fmtCompact(t.value)}</>} />
        <Stat label="العمولة المتوقعة" value={fmtCompact(t.expected)} hint="العمولة ناقص الرسوم الإدارية" />
        <Stat label="المستلم من المطوّر" value={fmtCompact(t.received)} />
        <Stat label="المتبقي على المطوّر" value={<span className={outstanding > 0 ? "text-flag" : undefined}>{fmtCompact(outstanding)}</span>} hint={<><Num>{t.pending}</Num> بيع بانتظار الاستلام الكامل</>} />
      </div>

      <Tabs
        active={tab}
        items={[
          { key: "projects", label: "المشاريع", href: base, count: projects.length },
          { key: "units", label: "الوحدات", href: `${base}?tab=units`, count: projects.reduce((x, p) => x + p._count.units, 0) },
        ]}
      />

      {tab === "projects" &&
        (projects.length === 0 ? (
          <div className="rounded-[16px] bg-surface ring-1 ring-line/80">
            <EmptyState icon={Building} title="لا مشاريع لهذا المطوّر" description="أضف مشروعاً من صفحة المشاريع واختر هذا المطوّر." action={<Link href="/app/projects" className={btn("secondary")}>صفحة المشاريع</Link>} />
          </div>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>المشروع</Th>
                <Th className="!text-end">الوحدات</Th>
                <Th className="!text-end">المبيعات</Th>
                <Th className="!text-end">قيمة المبيعات</Th>
                <Th className="!text-end">المتوقع</Th>
                <Th className="!text-end">المستلم</Th>
              </tr>
            </thead>
            <tbody>
              {projects.map((p) => {
                const s = per.get(p.id) ?? { count: 0, value: 0, expected: 0, received: 0 };
                return (
                  <tr key={p.id} className="hover:bg-paper/50">
                    <Td>
                      <Link href={`/app/projects/${p.id}`} className="font-medium text-ink hover:text-petrol hover:underline">{p.nameAr}</Link>
                      {!p.isActive && <Badge className="ms-2">متوقف</Badge>}
                    </Td>
                    <Td className="text-end"><Num>{p._count.units}</Num></Td>
                    <Td className="text-end"><Num>{s.count}</Num></Td>
                    <Td className="text-end"><Num>{fmtNum(s.value)}</Num></Td>
                    <Td className="text-end"><Num>{fmtNum(s.expected)}</Num></Td>
                    <Td className="text-end"><Num className={s.received < s.expected ? "text-flag" : "text-gain"}>{fmtNum(s.received)}</Num></Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        ))}

      {tab === "units" && (
        <>
          <form action={base} className="mb-4 flex flex-wrap items-end gap-3 rounded-[16px] bg-surface p-4 ring-1 ring-line/80">
            <input type="hidden" name="tab" value="units" />
            <Field label="المشروع" className="w-52">
              <Select name="project" defaultValue={projectFilter ?? ""} placeholder="كل المشاريع" options={projects.map((p) => ({ value: p.id, label: p.nameAr }))} />
            </Field>
            <Field label="الحالة" className="w-40">
              <Select name="sold" defaultValue={sp.sold === "1" || sp.sold === "0" ? sp.sold : ""} placeholder="الكل" options={[{ value: "0", label: "متاحة" }, { value: "1", label: "مُباعة" }]} />
            </Field>
            <Field label="رمز الوحدة" className="w-44"><Input name="q" defaultValue={q} dir="ltr" className="num" placeholder="A-112" /></Field>
            <button className={btn("secondary")}><Search className="size-4" /> عرض</button>
          </form>
          {units.length === 0 ? (
            <div className="rounded-[16px] bg-surface ring-1 ring-line/80">
              <EmptyState icon={LayoutGrid} title="لا وحدات مطابقة" description="غيّر الفلاتر أو أضف وحدات من صفحة المشروع." />
            </div>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>الوحدة</Th>
                  <Th>المشروع</Th>
                  <Th>النوع</Th>
                  <Th className="!text-end">المساحة</Th>
                  <Th className="!text-end">السعر</Th>
                  <Th>الحالة</Th>
                  <Th>بيعت إلى</Th>
                </tr>
              </thead>
              <tbody>
                {units.map((u) => {
                  const sale = u.sales[0];
                  return (
                    <tr key={u.id} className="hover:bg-paper/50">
                      <Td><Num className="font-medium text-ink">{u.code}</Num></Td>
                      <Td><Link href={`/app/projects/${u.project.id}`} className="text-slate hover:text-petrol hover:underline">{u.project.nameAr}</Link></Td>
                      <Td className="text-caption text-slate">{u.propertyTypeAr ?? "—"}</Td>
                      <Td className="text-end"><Num>{u.areaSize}</Num> م²</Td>
                      <Td className="text-end"><Num>{u.priceCurrency === "USD" ? fmtUsd(u.priceIqd) : `${fmtNum(u.priceIqd)} د.ع`}</Num></Td>
                      <Td>{sale ? <Badge>مُباعة</Badge> : u.status === "RESERVED" ? <Badge tone="petrol">محجوزة</Badge> : <Badge tone="gain">متاحة</Badge>}</Td>
                      <Td>
                        {sale ? (
                          <Link href={`/app/sales/${sale.id}`} className="text-caption text-petrol hover:underline">{sale.customer.name} · <Num>{sale.refNo}</Num></Link>
                        ) : (
                          <span className="text-caption text-slate">—</span>
                        )}
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </>
      )}
    </>
  );
}
