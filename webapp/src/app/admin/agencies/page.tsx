import Link from "next/link";
import { Building } from "lucide-react";
import type { AgencyStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { ago, fmtDate, fmtPhone } from "@/lib/format";
import { planLabel } from "@/lib/onboarding";
import { agencyStatusLabel } from "@/lib/labels";
import { Badge, EmptyState, Num, PageHeader, Table, Tabs, Td, Th } from "@/components/ui";
import { agencyTone } from "./status";

const TABS: { key: string; label: string; status?: AgencyStatus }[] = [
  { key: "review", label: "قيد المراجعة", status: "UNDER_REVIEW" },
  { key: "active", label: "فعّالة", status: "ACCEPTED" },
  { key: "incomplete", label: "تحتاج استكمال", status: "NEEDS_COMPLETION" },
  { key: "suspended", label: "موقوفة", status: "SUSPENDED" },
  { key: "rejected", label: "مرفوضة", status: "REJECTED" },
  { key: "all", label: "الكل" },
];

export default async function AgenciesPage({ searchParams }: PageProps<"/admin/agencies">) {
  await requireAdmin();
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.tab) ?? TABS[0];

  const [groups, agencies] = await Promise.all([
    prisma.agency.groupBy({ by: ["status"], _count: true }),
    prisma.agency.findMany({
      where: tab.status ? { status: tab.status } : {},
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { users: true, listings: true, leads: true } },
        users: { where: { role: "AGENCY_OWNER" }, take: 1, select: { name: true, phone: true } },
      },
    }),
  ]);
  const sales = await prisma.sale.groupBy({ by: ["agencyId"], where: { status: "CONFIRMED", agencyId: { in: agencies.map((a) => a.id) } }, _count: true });
  const salesOf = (id: string) => sales.find((x) => x.agencyId === id)?._count ?? 0;
  const count = (s?: AgencyStatus) => (s ? groups.find((g) => g.status === s)?._count ?? 0 : groups.reduce((n, g) => n + g._count, 0));

  return (
    <>
      <PageHeader title="الشركات" description="مراجعة طلبات انضمام الشركات العقارية ومتابعة حالتها على المنصة." />
      <Tabs active={tab.key} items={TABS.map((t) => ({ key: t.key, label: t.label, href: `/admin/agencies?tab=${t.key}`, count: count(t.status) }))} />

      {agencies.length === 0 ? (
        <div className="rounded-m border border-line bg-surface">
          <EmptyState
            icon={Building}
            title={tab.status === "UNDER_REVIEW" ? "لا توجد طلبات بانتظار المراجعة" : "لا توجد شركات في هذه القائمة"}
            description="عند تسجيل شركة جديدة تظهر هنا لمراجعة بياناتها."
          />
        </div>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>الشركة</Th>
              <Th>المالك</Th>
              <Th>الخطة</Th>
              <Th className="text-center">الفريق</Th>
              <Th className="text-center">الإعلانات</Th>
              <Th className="text-center">الطلبات</Th>
              <Th className="text-center">المبيعات</Th>
              <Th>الحالة</Th>
            </tr>
          </thead>
          <tbody>
            {agencies.map((a) => (
              <tr key={a.id} className="transition-colors hover:bg-paper/60">
                <Td>
                  <Link href={`/admin/agencies/${a.id}`} className="font-medium text-ink hover:text-petrol">
                    {a.nameAr}
                  </Link>
                  <p className="max-w-xs truncate text-caption text-slate">
                    {a.licenseNumber ? <>إجازة <Num>{a.licenseNumber}</Num></> : <span className="text-flag">بلا رقم إجازة</span>}
                    {a.addressAr && <> · {a.addressAr}</>}
                  </p>
                </Td>
                <Td>
                  {a.users[0] ? (
                    <>
                      <p className="text-body text-ink">{a.users[0].name}</p>
                      <p className="text-caption text-slate"><Num>{fmtPhone(a.users[0].phone)}</Num></p>
                    </>
                  ) : <span className="text-caption text-slate">بلا مالك</span>}
                </Td>
                <Td>
                  <p className="text-body text-ink">{planLabel[a.plan] ?? a.plan}</p>
                  {a.plan === "trial" && a.trialEndsAt && (
                    <p className={a.trialEndsAt < new Date() ? "text-caption text-flag" : "text-caption text-slate"}>
                      {a.trialEndsAt < new Date() ? "انتهت" : "تنتهي"} <Num>{fmtDate(a.trialEndsAt)}</Num>
                    </p>
                  )}
                </Td>
                <Td className="text-center"><Num>{a._count.users}</Num></Td>
                <Td className="text-center"><Num>{a._count.listings}</Num></Td>
                <Td className="text-center"><Num>{a._count.leads}</Num></Td>
                <Td className="text-center"><Num>{salesOf(a.id)}</Num></Td>
                <Td>
                  <Badge tone={agencyTone[a.status]}>{agencyStatusLabel[a.status]}</Badge>
                  <p className="mt-0.5 text-micro text-slate">سُجّلت {ago(a.createdAt)}</p>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
