import { FINANCE } from "@/lib/session";
import { xlsxResponse } from "@/lib/xlsx";
import { fmtIqd } from "@/lib/money";
import { PEOPLE_COLS, SALE_COLS, exportUser, forbidden, loadProjectReport, parseRange, personOut, rangeLabel, reportPdf, saleOut } from "@/lib/reports";

export async function GET(req: Request) {
  const user = await exportUser(FINANCE);
  if (!user) return forbidden();
  const sp = new URL(req.url).searchParams;
  const range = parseRange(sp);
  const r = await loadProjectReport(user.agencyId, range, {
    projectId: sp.get("projectId") ?? undefined,
    developerId: sp.get("developerId") ?? undefined,
    includeAgents: sp.get("includeAgents") === "1",
  });
  if (!r) return new Response("اختر مطوّراً أو مشروعاً", { status: 400 });
  const scope = r.scope.kind === "project" ? `مشروع ${r.scope.name} (${r.scope.developerName})` : `المطوّر ${r.scope.name}`;
  const totals = { refNo: "المجموع", ...r.totals, salesCount: undefined };

  if (sp.get("format") === "pdf") {
    return reportPdf(user.agencyId, {
      title: "تقرير المشاريع",
      subtitle: `${scope} · الفترة: ${rangeLabel(range)}`,
      filename: "project-report.pdf",
      landscape: true,
      stats: [["عدد المبيعات", String(r.totals.salesCount)], ["إجمالي البيع", fmtIqd(r.totals.totalPriceIqd)], ["صافي العمولة", fmtIqd(r.totals.netCommissionIqd)], ["حصة الشركة", fmtIqd(r.totals.companyRemainingIqd)]],
      sections: [
        { title: "المبيعات", cols: SALE_COLS.filter((c) => c.key !== "netCommissionUsd"), rows: r.items.map(saleOut), totals },
        ...(r.agents.length ? [{ title: "عمولات الأشخاص", cols: PEOPLE_COLS, rows: r.agents.map(personOut) }] : []),
      ],
    });
  }
  return xlsxResponse("project-report.xlsx", [
    {
      name: "ملخص",
      columns: [{ header: "البند", key: "k", width: 24 }, { header: "القيمة", key: "v", width: 30 }],
      rows: [
        { k: "النطاق", v: scope },
        { k: "الفترة", v: rangeLabel(range) },
        { k: "عدد المبيعات", v: r.totals.salesCount },
        { k: "إجمالي البيع", v: r.totals.totalPriceIqd },
        { k: "صافي العمولة", v: r.totals.netCommissionIqd },
        { k: "حصة الشركة", v: r.totals.companyRemainingIqd },
      ],
    },
    { name: "المبيعات", columns: SALE_COLS, rows: r.items.map(saleOut), totals },
    ...(r.agents.length ? [{ name: "الأشخاص", columns: PEOPLE_COLS, rows: r.agents.map(personOut) }] : []),
  ]);
}
