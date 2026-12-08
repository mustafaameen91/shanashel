import { FINANCE } from "@/lib/session";
import { xlsxResponse } from "@/lib/xlsx";
import { fmtIqd } from "@/lib/money";
import { CATEGORIES, PEOPLE_COLS, SALE_COLS, exportUser, forbidden, loadGeneral, parseCategory, parseRange, personOut, rangeLabel, reportPdf, saleOut } from "@/lib/reports";

export async function GET(req: Request) {
  const user = await exportUser(FINANCE);
  if (!user) return forbidden();
  const sp = new URL(req.url).searchParams;
  const range = parseRange(sp);
  const category = parseCategory(sp.get("category"));
  const r = await loadGeneral(user.agencyId, range, category);
  const isSales = category === "sales";
  const saleTotals = { refNo: "المجموع", ...r.totals, salesCount: undefined };
  const peopleTotals = { name: `المجموع (${r.peopleTotals.peopleCount})`, ...r.peopleTotals };
  const title = `التقرير العام: ${CATEGORIES[category]}`;

  if (sp.get("format") === "pdf") {
    return reportPdf(user.agencyId, {
      title,
      subtitle: `الفترة: ${rangeLabel(range)}`,
      filename: `general-${category}.pdf`,
      landscape: isSales,
      stats: isSales
        ? [["عدد المبيعات", String(r.totals.salesCount)], ["إجمالي البيع", fmtIqd(r.totals.totalPriceIqd)], ["صافي العمولة", fmtIqd(r.totals.netCommissionIqd)], ["حصة الشركة", fmtIqd(r.totals.companyRemainingIqd)]]
        : [["عدد الأشخاص", String(r.peopleTotals.peopleCount)], ["الإجمالي", fmtIqd(r.peopleTotals.totalIqd)], ["مدفوع", fmtIqd(r.peopleTotals.paidIqd)], ["متبقٍ", fmtIqd(r.peopleTotals.unpaidIqd)]],
      sections: [
        isSales
          ? { cols: SALE_COLS.filter((c) => c.key !== "netCommissionUsd"), rows: r.items.map(saleOut), totals: saleTotals }
          : { cols: PEOPLE_COLS, rows: r.people.map(personOut), totals: peopleTotals },
      ],
    });
  }
  return xlsxResponse(`general-${category}.xlsx`, [
    {
      name: "ملخص",
      columns: [{ header: "البند", key: "k", width: 24 }, { header: "القيمة", key: "v", width: 24 }],
      rows: [
        { k: "التقرير", v: CATEGORIES[category] },
        { k: "الفترة", v: rangeLabel(range) },
        { k: "عدد المبيعات", v: r.totals.salesCount },
        { k: "إجمالي البيع", v: r.totals.totalPriceIqd },
        { k: "صافي العمولة", v: r.totals.netCommissionIqd },
        { k: "حصة الشركة", v: r.totals.companyRemainingIqd },
        ...(isSales ? [] : [{ k: "عمولات الأشخاص", v: r.peopleTotals.totalIqd }, { k: "مدفوع", v: r.peopleTotals.paidIqd }, { k: "متبقٍ", v: r.peopleTotals.unpaidIqd }]),
      ],
    },
    isSales
      ? { name: "المبيعات", columns: SALE_COLS, rows: r.items.map(saleOut), totals: saleTotals }
      : { name: "الأشخاص", columns: PEOPLE_COLS, rows: r.people.map(personOut), totals: peopleTotals },
  ]);
}
