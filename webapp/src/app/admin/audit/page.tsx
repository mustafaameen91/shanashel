import Link from "next/link";
import { History } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { fmtDateTime } from "@/lib/format";
import { auditActionLabel } from "@/lib/audit";
import { Avatar, Badge, EmptyState, Num, PageHeader, Table, Td, Th, btn, cx, type Tone } from "@/components/ui";

const PER_PAGE = 30;
const tone = (action: string): Tone =>
  /reject|suspend|deactivate|disable/.test(action) ? "flag" : /accept|approve|activate|enable/.test(action) ? "gain" : "neutral";

export default async function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  await requireAdmin();
  const sp = await searchParams;
  const total = await prisma.auditLog.count();
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number.parseInt(String(sp.page ?? "1"), 10) || 1));
  const rows = await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE });

  return (
    <>
      <PageHeader title="سجل العمليات" description="كل قرار إشرافي يُسجَّل هنا باسم من اتخذه ووقته. السجل للقراءة فقط." />

      {rows.length === 0 ? (
        <div className="rounded-m border border-line bg-surface">
          <EmptyState icon={History} title="السجل فارغ" description="ستظهر هنا قرارات قبول الشركات ونشر الإعلانات والتوثيق فور اتخاذها." />
        </div>
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <Th className="w-40">الوقت</Th>
                <Th className="w-48">المنفّذ</Th>
                <Th className="w-44">العملية</Th>
                <Th>التفاصيل</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <Td className="text-caption text-slate"><bdi>{fmtDateTime(r.createdAt)}</bdi></Td>
                  <Td>
                    <span className="flex items-center gap-2"><Avatar name={r.actorName} size="sm" /><span className="text-caption text-ink">{r.actorName}</span></span>
                  </Td>
                  <Td><Badge tone={tone(r.action)}>{auditActionLabel[r.action] ?? r.action}</Badge></Td>
                  <Td className="text-caption text-ink">{r.summary}</Td>
                </tr>
              ))}
            </tbody>
          </Table>

          <nav className="mt-4 flex items-center justify-between text-caption text-slate" aria-label="الصفحات">
            <span>
              صفحة <Num>{page}</Num> من <Num>{pages}</Num> · <Num>{total}</Num> عملية
            </span>
            <div className="flex gap-2">
              <Link href={`/admin/audit?page=${page - 1}`} aria-disabled={page <= 1} className={cx(btn("secondary", "sm"), page <= 1 && "pointer-events-none opacity-50")}>السابق</Link>
              <Link href={`/admin/audit?page=${page + 1}`} aria-disabled={page >= pages} className={cx(btn("secondary", "sm"), page >= pages && "pointer-events-none opacity-50")}>التالي</Link>
            </div>
          </nav>
        </>
      )}
    </>
  );
}
