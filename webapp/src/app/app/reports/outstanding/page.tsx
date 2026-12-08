import Link from "next/link";
import { Banknote, ChevronDown, ReceiptText, Users } from "lucide-react";
import type { EmploymentType } from "@prisma/client";
import { requireAgency, FINANCE } from "@/lib/session";
import { fmtCompact, fmtIqd, fmtNum } from "@/lib/money";
import { employmentLabel, roleLabel, splitRoleLabel } from "@/lib/labels";
import { loadOutstanding } from "@/lib/reports";
import { Avatar, Card, EmptyState, Num, PageHeader, Stat } from "@/components/ui";
import { Chips, ExportLinks } from "../_ui";

export default async function OutstandingPage({ searchParams }: PageProps<"/app/reports/outstanding">) {
  const user = await requireAgency(FINANCE);
  const sp = await searchParams;
  const emp: EmploymentType | undefined = sp.employment === "EMPLOYEE" || sp.employment === "FREELANCER" ? sp.employment : undefined;
  const { items, totals } = await loadOutstanding(user.agencyId, emp);
  const max = Math.max(1, ...items.map((i) => i.outstandingIqd));

  return (
    <>
      <PageHeader
        title="العمولات المستحقة"
        description="ما تبقّى غير مدفوع من حصص العمولة على كل المبيعات المؤكدة، لكل مستفيد."
        actions={
          <>
            <Chips
              active={emp ?? "all"}
              items={[
                { key: "all", label: "الكل", href: "/app/reports/outstanding" },
                { key: "EMPLOYEE", label: "الموظفون", href: "/app/reports/outstanding?employment=EMPLOYEE" },
                { key: "FREELANCER", label: "المستقلون", href: "/app/reports/outstanding?employment=FREELANCER" },
              ]}
            />
            <ExportLinks href={`/app/reports/outstanding/export${emp ? `?employment=${emp}` : ""}`} formats={["xlsx"]} />
          </>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="إجمالي المستحق" icon={Banknote} value={<span className={totals.outstandingIqd > 0 ? "text-flag" : undefined}>{fmtCompact(totals.outstandingIqd)}</span>} />
        <Stat label="المستفيدون" icon={Users} value={<Num>{totals.people}</Num>} />
        <Stat label="حصص غير مسدّدة" icon={ReceiptText} value={<Num>{totals.splits}</Num>} />
      </div>

      {items.length === 0 ? (
        <Card className="mt-6">
          <EmptyState icon={Banknote} title="لا عمولات مستحقة" description="كل حصص العمولة على المبيعات المؤكدة مدفوعة بالكامل." />
        </Card>
      ) : (
        <Card className="mt-6" bodyClassName="p-0">
          <ul className="divide-y divide-line">
            {items.map((p) => (
              <li key={p.key}>
                <details className="group">
                  <summary className="grid cursor-pointer list-none grid-cols-[auto_1fr_auto] items-center gap-4 px-6 py-4 hover:bg-paper/60 sm:grid-cols-[auto_14rem_1fr_auto_auto]">
                    <Avatar name={p.name} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-ink">{p.name}</span>
                      <span className="text-micro text-slate">
                        {p.role ? roleLabel[p.role] : "بالاسم فقط"}
                        {p.employmentType && <> · {employmentLabel[p.employmentType]}</>} · <Num>{p.splits.length}</Num> حصة
                      </span>
                    </span>
                    <span className="hidden h-2 sm:block" aria-hidden>
                      <span className="block h-full rounded-e-[4px] bg-flag/70" style={{ width: `${Math.max(2, (p.outstandingIqd / max) * 100)}%` }} />
                    </span>
                    <Num className="font-display font-semibold text-ink">{fmtIqd(p.outstandingIqd)}</Num>
                    <ChevronDown className="size-4 text-slate transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="overflow-x-auto bg-paper/50 px-6 pb-4">
                    <table className="w-full min-w-[720px] text-caption">
                      <thead>
                        <tr className="text-slate">
                          <th className="py-2 text-start font-normal">المرجع</th>
                          <th className="py-2 text-start font-normal">التاريخ</th>
                          <th className="py-2 text-start font-normal">الزبون</th>
                          <th className="py-2 text-start font-normal">المشروع</th>
                          <th className="py-2 text-start font-normal">الدور</th>
                          <th className="py-2 text-end font-normal">الحصة</th>
                          <th className="py-2 text-end font-normal">مدفوع</th>
                          <th className="py-2 text-end font-normal">متبقٍ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {p.splits.map((s) => (
                          <tr key={s.splitId} className="border-t border-line/60">
                            <td className="py-2"><Link href={`/app/sales/${s.saleId}`} className="text-petrol hover:underline"><Num>{s.refNo ?? "-"}</Num></Link></td>
                            <td className="py-2"><Num className="text-slate">{s.saleDate ?? "-"}</Num></td>
                            <td className="py-2 text-ink">{s.customerName}</td>
                            <td className="py-2 text-slate">{s.projectName ?? "-"}</td>
                            <td className="py-2 text-slate">{splitRoleLabel[s.role]}</td>
                            <td className="py-2 text-end"><Num>{fmtNum(s.amountIqd)}</Num></td>
                            <td className="py-2 text-end"><Num className="text-slate">{fmtNum(s.paidIqd)}</Num></td>
                            <td className="py-2 text-end"><Num className="font-medium text-flag">{fmtNum(s.remainingIqd)}</Num></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {p.userId && <Link href={`/app/people/${p.userId}`} className="mt-2 inline-block text-caption text-petrol hover:underline">فتح الملف الشخصي</Link>}
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
