import { FINANCE } from "@/lib/session";
import { xlsxResponse } from "@/lib/xlsx";
import { L, exportUser, forbidden, loadOutstanding } from "@/lib/reports";

export async function GET(req: Request) {
  const user = await exportUser(FINANCE);
  if (!user) return forbidden();
  const e = new URL(req.url).searchParams.get("employment");
  const emp = e === "EMPLOYEE" || e === "FREELANCER" ? e : undefined;
  const { items, totals } = await loadOutstanding(user.agencyId, emp);
  return xlsxResponse("outstanding-commissions.xlsx", [
    {
      name: "المستفيدون",
      columns: [
        { header: "الاسم", key: "name", width: 26 },
        { header: "الدور", key: "roleL", width: 16 },
        { header: "التوظيف", key: "empL", width: 12 },
        { header: "عدد الحصص", key: "count", width: 12 },
        { header: "المستحق", key: "outstandingIqd", width: 18, money: true },
      ],
      rows: items.map((p) => ({ ...p, roleL: p.role ? L.roleLabel[p.role] : "بالاسم فقط", empL: p.employmentType ? L.employmentLabel[p.employmentType] : "-", count: p.splits.length })),
      totals: { name: `المجموع (${totals.people})`, count: totals.splits, outstandingIqd: totals.outstandingIqd },
    },
    {
      name: "تفاصيل الحصص",
      columns: [
        { header: "المستفيد", key: "person", width: 24 },
        { header: "المرجع", key: "refNo", width: 14 },
        { header: "التاريخ", key: "saleDate", width: 13 },
        { header: "الزبون", key: "customerName", width: 22 },
        { header: "المشروع", key: "projectName", width: 18 },
        { header: "الدور", key: "roleL", width: 14 },
        { header: "الحصة", key: "amountIqd", width: 16, money: true },
        { header: "مدفوع", key: "paidIqd", width: 16, money: true },
        { header: "متبقٍ", key: "remainingIqd", width: 16, money: true },
      ],
      rows: items.flatMap((p) => p.splits.map((s) => ({ ...s, person: p.name, roleL: L.splitRoleLabel[s.role] }))),
    },
  ]);
}
