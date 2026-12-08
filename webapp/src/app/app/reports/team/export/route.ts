import type { Track } from "@prisma/client";
import { MANAGERS } from "@/lib/session";
import { xlsxResponse } from "@/lib/xlsx";
import { roleLabel, trackLabel } from "@/lib/labels";
import { csvResponse, exportUser, forbidden, fmtSeconds, loadTeam, parseRange, rangeLabel } from "@/lib/reports";

const COLS = [
  { header: "الاسم", key: "name", width: 24 },
  { header: "الدور", key: "roleL", width: 16 },
  { header: "الطلبات", key: "leads", width: 10 },
  { header: "محوَّلة", key: "converted", width: 10 },
  { header: "التحويل", key: "conv", width: 10 },
  { header: "مفتوحة", key: "open", width: 10 },
  { header: "رابحة", key: "won", width: 10 },
  { header: "خاسرة", key: "lost", width: 10 },
  { header: "قيمة المفتوحة", key: "pipelineValue", width: 18, money: true },
  { header: "قيمة الرابحة", key: "wonValue", width: 18, money: true },
  { header: "فاتته المهلة", key: "bounces", width: 12 },
  { header: "النشاطات", key: "activities", width: 10 },
  { header: "ضمن المهلة", key: "sla", width: 12 },
  { header: "متوسط الرد", key: "resp", width: 12 },
];

export async function GET(req: Request) {
  const user = await exportUser(MANAGERS);
  if (!user) return forbidden();
  const sp = new URL(req.url).searchParams;
  const range = parseRange(sp);
  const t = sp.get("track");
  const track: Track | undefined = t === "SALE" || t === "RENT" ? t : undefined;
  const { rows, totals } = await loadTeam(user.agencyId, range, track);
  const data = rows.map((r) => ({
    ...r,
    roleL: roleLabel[r.role],
    conv: r.conversion == null ? "-" : `${r.conversion}%`,
    sla: r.slaPct == null ? "-" : `${r.slaPct}%`,
    resp: fmtSeconds(r.avgResponse),
  }));
  if (sp.get("format") === "csv") {
    return csvResponse("team-report.csv", [COLS.map((c) => c.header), ...data.map((r) => COLS.map((c) => (r as Record<string, unknown>)[c.key]))]);
  }
  return xlsxResponse("team-report.xlsx", [
    {
      name: "ملخص",
      columns: [{ header: "البند", key: "k", width: 26 }, { header: "القيمة", key: "v", width: 24 }],
      rows: [
        { k: "الفترة", v: rangeLabel(range) },
        { k: "المسار", v: track ? trackLabel[track] : "الكل" },
        { k: "الطلبات", v: totals.leads },
        { k: "رابحة", v: totals.won },
        { k: "خاسرة", v: totals.lost },
        { k: "التحويل = الرابحة ÷ (الرابحة + الخاسرة)", v: totals.conversion == null ? "-" : `${totals.conversion}%` },
        { k: "قيمة الرابحة", v: totals.wonValue },
        { k: "قيمة المفتوحة", v: totals.pipelineValue },
      ],
    },
    {
      name: "التفاصيل",
      columns: COLS,
      rows: data,
      totals: { name: "المجموع", leads: totals.leads, converted: totals.converted, conv: totals.conversion == null ? "-" : `${totals.conversion}%`, open: totals.open, won: totals.won, lost: totals.lost, pipelineValue: totals.pipelineValue, wonValue: totals.wonValue, bounces: totals.bounces, activities: totals.activities },
    },
  ]);
}
