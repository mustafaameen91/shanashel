import { FINANCE } from "@/lib/session";
import { xlsxResponse } from "@/lib/xlsx";
import { exportUser, forbidden, loadConfirmedSales, monthName, monthlyByProject, monthlyCommissionRows, monthsOfYear } from "@/lib/reports";

export async function GET(req: Request) {
  const user = await exportUser(FINANCE);
  if (!user) return forbidden();
  const y = Number(new URL(req.url).searchParams.get("year"));
  const year = Number.isInteger(y) && y > 2000 && y < 2100 ? y : new Date().getFullYear();
  const sales = await loadConfirmedSales(user.agencyId, { saleDate: { gte: new Date(Date.UTC(year, 0, 1)), lt: new Date(Date.UTC(year + 1, 0, 1)) } });
  const months = monthlyCommissionRows(sales, monthsOfYear(year)).map((m) => ({ ...m, month: monthName(m.ym, true) }));
  const sum = (k: keyof (typeof months)[number]) => months.reduce((a, m) => a + Number(m[k]), 0);
  return xlsxResponse(`monthly-${year}.xlsx`, [
    {
      name: "حسب الشهر",
      columns: [
        { header: "الشهر", key: "month", width: 18 },
        { header: "المبيعات", key: "salesCount", width: 10 },
        { header: "إجمالي البيع", key: "totalPriceIqd", width: 18, money: true },
        { header: "صافي العمولة", key: "netCommissionIqd", width: 18, money: true },
        { header: "الوكلاء", key: "agentsIqd", width: 16, money: true },
        { header: "المدير", key: "managerIqd", width: 16, money: true },
        { header: "قائد الفريق", key: "teamLeaderIqd", width: 16, money: true },
        { header: "آخرون", key: "othersIqd", width: 16, money: true },
        { header: "الشركة", key: "companyRemainingIqd", width: 18, money: true },
      ],
      rows: months,
      totals: {
        month: "المجموع", salesCount: sum("salesCount"), totalPriceIqd: sum("totalPriceIqd"), netCommissionIqd: sum("netCommissionIqd"),
        agentsIqd: sum("agentsIqd"), managerIqd: sum("managerIqd"), teamLeaderIqd: sum("teamLeaderIqd"), othersIqd: sum("othersIqd"), companyRemainingIqd: sum("companyRemainingIqd"),
      },
    },
    {
      name: "حسب المشروع",
      columns: [
        { header: "الشهر", key: "month", width: 18 },
        { header: "المشروع", key: "projectName", width: 24 },
        { header: "المبيعات", key: "salesCount", width: 10 },
        { header: "إجمالي البيع", key: "totalPriceIqd", width: 18, money: true },
        { header: "صافي العمولة", key: "netCommissionIqd", width: 18, money: true },
        { header: "حصة الشركة", key: "companyRemainingIqd", width: 18, money: true },
      ],
      rows: monthlyByProject(sales).map((r) => ({ ...r, month: monthName(r.ym, true) })),
    },
  ]);
}
