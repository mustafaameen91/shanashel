import Link from "next/link";
import { Landmark, Phone, Search, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, FINANCE, isManager } from "@/lib/session";
import { fmtCompact, num, round2 } from "@/lib/money";
import { fmtPhone } from "@/lib/format";
import { Badge, EmptyState, Input, Num, PageHeader, Table, Td, Th, btn, cx } from "@/components/ui";
import { ConfirmButton } from "@/components/client";
import { DeveloperDialog } from "./DeveloperDialog";
import { deleteDeveloper, toggleDeveloper } from "./actions";

export default async function DevelopersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireAgency(FINANCE);
  const a = user.agencyId;
  const q = (await searchParams).q?.trim().slice(0, 100) ?? "";
  const [devs, stats] = await Promise.all([
    prisma.developer.findMany({
      where: { agencyId: a, ...(q ? { OR: [{ name: { contains: q } }, { phone: { contains: q } }] } : {}) },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
      include: { projects: { select: { id: true } } },
    }),
    prisma.sale.groupBy({
      by: ["projectId"],
      where: { agencyId: a, status: "CONFIRMED", projectId: { not: null } },
      _count: { _all: true },
      _sum: { totalPriceIqd: true, commissionIqd: true },
    }),
  ]);
  const byProject = new Map(stats.map((s) => [s.projectId!, s]));
  const rows = devs.map((d) => {
    let count = 0, value = 0, commission = 0;
    for (const p of d.projects) {
      const s = byProject.get(p.id);
      if (!s) continue;
      count += s._count._all;
      value += num(s._sum.totalPriceIqd);
      commission += num(s._sum.commissionIqd);
    }
    return { ...d, count, value: round2(value), commission: round2(commission) };
  });
  const manager = isManager(user.role);

  return (
    <>
      <PageHeader
        back={{ href: "/app/projects", label: "المشاريع والمطوّرون" }}
        title="المطوّرون"
        description="الشركات المطوّرة التي تتعامل معها الشركة، مع مشاريعها ومبيعاتها المؤكدة والعمولة المتفق عليها."
        actions={<DeveloperDialog primary />}
      />
      <form action="/app/developers" className="mb-4 flex max-w-md gap-2">
        <Input name="q" defaultValue={q} placeholder="ابحث بالاسم أو الهاتف" aria-label="بحث" />
        <button className={btn("secondary")}><Search className="size-4" /> بحث</button>
      </form>

      {rows.length === 0 ? (
        <div className="rounded-[16px] bg-surface ring-1 ring-line/80">
          <EmptyState
            icon={Landmark}
            title={q ? "لا نتائج" : "لا مطوّرين بعد"}
            description={q ? "جرّب اسماً آخر." : "أضف الشركات المطوّرة ثم أضف مشاريعها ووحداتها."}
            action={q ? <Link href="/app/developers" className={btn("secondary")}>عرض الكل</Link> : <DeveloperDialog primary />}
          />
        </div>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>المطوّر</Th>
              <Th>الهاتف</Th>
              <Th className="!text-end">المشاريع</Th>
              <Th className="!text-end">مبيعات مؤكدة</Th>
              <Th className="!text-end">قيمة المبيعات</Th>
              <Th className="!text-end">العمولة</Th>
              <Th><span className="sr-only">إجراءات</span></Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((d) => (
              <tr key={d.id} className={cx("hover:bg-paper/50", !d.isActive && "bg-paper/40")}>
                <Td>
                  <Link href={`/app/developers/${d.id}`} className="font-medium text-ink hover:text-petrol hover:underline">{d.name}</Link>
                  {!d.isActive && <Badge className="ms-2">متوقف</Badge>}
                </Td>
                <Td className="text-caption text-slate">{d.phone ? <span className="flex items-center gap-1"><Phone className="size-3" /><Num>{fmtPhone(d.phone)}</Num></span> : "—"}</Td>
                <Td className="text-end"><Num>{d.projects.length}</Num></Td>
                <Td className="text-end"><Num>{d.count}</Num></Td>
                <Td className="text-end"><Num>{fmtCompact(d.value)}</Num></Td>
                <Td className="text-end"><Num className="font-medium text-ink">{fmtCompact(d.commission)}</Num></Td>
                <Td>
                  <div className="flex items-center justify-end gap-1">
                    <DeveloperDialog developer={{ id: d.id, name: d.name, phone: d.phone, isActive: d.isActive }} />
                    <ConfirmButton action={toggleDeveloper} fields={{ id: d.id }} variant={d.isActive ? "ghost" : "secondary"} confirm={d.isActive ? `إيقاف «${d.name}»؟ لن يظهر عند إضافة مشروع جديد.` : `إعادة تفعيل «${d.name}»؟`}>
                      {d.isActive ? "إيقاف" : "تفعيل"}
                    </ConfirmButton>
                    {manager && (d.projects.length === 0 ? (
                      <ConfirmButton action={deleteDeveloper} fields={{ id: d.id }} variant="ghost" confirm={`حذف «${d.name}» نهائياً؟`}>
                        <Trash2 className="size-4" aria-label={`حذف ${d.name}`} />
                      </ConfirmButton>
                    ) : (
                      <span title="لا يمكن حذف مطوّر له مشاريع" className={cx(btn("ghost", "sm"), "cursor-not-allowed opacity-40")}>
                        <Trash2 className="size-4" aria-label="الحذف غير متاح" />
                      </span>
                    ))}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
