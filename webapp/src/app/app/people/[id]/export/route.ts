import { prisma } from "@/lib/db";
import { FINANCE, isManager } from "@/lib/session";
import { xlsxResponse } from "@/lib/xlsx";
import { fmtIqd } from "@/lib/money";
import { payMethodLabel } from "@/lib/labels";
import { L, exportUser, forbidden, loadPersonCrm, loadPersonFinance, parseRange, rangeLabel, reportPdf } from "@/lib/reports";

const SPLIT_COLS = [
  { header: "المرجع", key: "refNo", width: 14 },
  { header: "التاريخ", key: "saleDate", width: 13 },
  { header: "الزبون", key: "customerName", width: 22 },
  { header: "المشروع", key: "projectName", width: 18 },
  { header: "سعر البيع", key: "totalPriceIqd", width: 18, money: true },
  { header: "الدور", key: "roleL", width: 14 },
  { header: "النسبة %", key: "percentage", width: 10 },
  { header: "الحصة", key: "amountIqd", width: 16, money: true },
  { header: "مدفوع", key: "paidIqd", width: 16, money: true },
  { header: "متبقٍ", key: "remainingIqd", width: 16, money: true },
];
const PAY_COLS = [
  { header: "التاريخ", key: "paidOn", width: 13 },
  { header: "المرجع", key: "refNo", width: 14 },
  { header: "الطريقة", key: "methodL", width: 14 },
  { header: "المبلغ", key: "amountIqd", width: 18, money: true },
  { header: "ملاحظات", key: "notes", width: 30 },
];

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await exportUser(FINANCE);
  if (!user) return forbidden();
  const { id } = await ctx.params;
  const person = await prisma.user.findFirst({ where: { id, agencyId: user.agencyId }, select: { name: true, role: true } });
  if (!person) return new Response("غير موجود", { status: 404 });
  const sp = new URL(req.url).searchParams;
  const range = parseRange(sp);
  const [fin, crm] = await Promise.all([loadPersonFinance(user.agencyId, id, range), isManager(user.role) ? loadPersonCrm(user.agencyId, id, range) : null]);
  const s = fin.stats;
  const splits = fin.items.map((x) => ({ ...x, roleL: L.splitRoleLabel[x.role] }));
  const payments = fin.payments.map((p) => ({ ...p, methodL: payMethodLabel[p.method as keyof typeof payMethodLabel] ?? p.method }));
  const splitTotals = { refNo: "المجموع", amountIqd: s.totalIqd, paidIqd: s.paidIqd, remainingIqd: s.remainingIqd };

  if (sp.get("format") === "pdf") {
    return reportPdf(user.agencyId, {
      title: `ملف ${person.name}`,
      subtitle: `${L.roleLabel[person.role]} · الفترة: ${rangeLabel(range)}${crm ? ` · الطلبات ${crm.leads} · رابحة ${crm.won} · التحويل \u2066${crm.conversion ?? "-"}%\u2069` : ""}`,
      filename: "person-profile.pdf",
      stats: [["عدد المبيعات", String(s.totalSales)], ["إجمالي العمولة", fmtIqd(s.totalIqd)], ["مدفوع", fmtIqd(s.paidIqd)], ["متبقٍ", fmtIqd(s.remainingIqd)]],
      sections: [
        { title: "حصص العمولة", cols: SPLIT_COLS.filter((c) => c.key !== "totalPriceIqd" && c.key !== "percentage"), rows: splits, totals: splitTotals },
        { title: "الدفعات", cols: PAY_COLS, rows: payments },
      ],
    });
  }
  return xlsxResponse("person-profile.xlsx", [
    {
      name: "ملخص",
      columns: [{ header: "البند", key: "k", width: 26 }, { header: "القيمة", key: "v", width: 26 }],
      rows: [
        { k: "الاسم", v: person.name },
        { k: "الدور", v: L.roleLabel[person.role] },
        { k: "الفترة", v: rangeLabel(range) },
        { k: "عدد المبيعات", v: s.totalSales },
        { k: "إجمالي العمولة", v: s.totalIqd },
        { k: "مدفوع", v: s.paidIqd },
        { k: "متبقٍ", v: s.remainingIqd },
        ...(crm
          ? [
              { k: "الطلبات", v: crm.leads },
              { k: "رابحة", v: crm.won },
              { k: "خاسرة", v: crm.lost },
              { k: "التحويل = الرابحة ÷ (الرابحة + الخاسرة)", v: crm.conversion == null ? "-" : `${crm.conversion}%` },
              { k: "قيمة المفتوحة", v: crm.pipelineValue },
              { k: "النشاطات", v: crm.activities },
              { k: "فاتته المهلة", v: crm.bounces },
            ]
          : []),
      ],
    },
    { name: "حصص العمولة", columns: SPLIT_COLS, rows: splits, totals: splitTotals },
    { name: "الدفعات", columns: PAY_COLS, rows: payments },
  ]);
}
