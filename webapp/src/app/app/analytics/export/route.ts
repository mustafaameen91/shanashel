import { prisma } from "@/lib/db";
import { FINANCE, isFinance } from "@/lib/session";
import { num } from "@/lib/money";
import { channelLabel, sourceLabel, viewingStatusLabel } from "@/lib/labels";
import { csvResponse, exportUser, forbidden, parseRange, timeWhere } from "@/lib/reports";

const DAY = 86_400_000;

/** Summary CSV of /app/analytics for the selected window (custom range or preset). */
export async function GET(req: Request) {
  const user = await exportUser(FINANCE);
  if (!user) return forbidden();
  const a = user.agencyId;
  const sp = new URL(req.url).searchParams;
  const range = parseRange(sp);
  const now = new Date();
  const p = sp.get("period");
  const presetStart = p === "d30" ? new Date(now.getTime() - 30 * DAY) : p === "ytd" ? new Date(now.getFullYear(), 0, 1) : new Date(now.getFullYear(), now.getMonth() - (p === "m6" ? 6 : 3), now.getDate());
  const w = timeWhere(range) ?? { gte: presetStart, lte: now };

  const [leads, closed, viewings, views, byChannel, bySource, sales, top] = await Promise.all([
    prisma.lead.count({ where: { agencyId: a, createdAt: w } }),
    prisma.lead.findMany({ where: { agencyId: a, stage: { OR: [{ isWon: true }, { isLost: true }] }, OR: [{ closedAt: w }, { closedAt: null, updatedAt: w }] }, select: { stage: { select: { isWon: true } } } }),
    prisma.viewing.groupBy({ by: ["status"], where: { agencyId: a, createdAt: w }, _count: { _all: true } }),
    prisma.listing.aggregate({ where: { agencyId: a }, _sum: { viewsCount: true } }),
    prisma.lead.groupBy({ by: ["channel"], where: { agencyId: a, source: "LISTING", createdAt: w }, _count: { _all: true } }),
    prisma.lead.groupBy({ by: ["source"], where: { agencyId: a, createdAt: w }, _count: { _all: true } }),
    isFinance(user.role)
      ? prisma.sale.aggregate({ where: { agencyId: a, status: "CONFIRMED", saleDate: { gte: new Date(w.gte as Date), lte: new Date(w.lte as Date) } }, _sum: { totalPriceIqd: true, netCommissionIqd: true, companyShareIqd: true }, _count: true })
      : null,
    prisma.listing.findMany({ where: { agencyId: a }, select: { titleAr: true, viewsCount: true, _count: { select: { leads: true } } }, orderBy: { viewsCount: "desc" }, take: 50 }),
  ]);
  const won = closed.filter((l) => l.stage.isWon).length;
  const viewingsTotal = viewings.reduce((t, v) => t + v._count._all, 0);
  const totalViews = views._sum.viewsCount ?? 0;
  const pct = (x: number, y: number) => (y ? `${Math.round((x / y) * 100)}%` : "-");
  const day = (d: unknown) => (d instanceof Date ? d.toISOString().slice(0, 10) : "");

  const rows: unknown[][] = [
    ["المؤشر", "القيمة"],
    ["من", day(w.gte)],
    ["إلى", day(w.lte)],
    ["الطلبات الواردة", leads],
    ["رابحة (مغلقة في الفترة)", won],
    ["خاسرة (مغلقة في الفترة)", closed.length - won],
    ["نسبة التحويل = الرابحة ÷ المغلقة", pct(won, closed.length)],
    ["مشاهدات الإعلانات (منذ النشر)", totalViews],
    ["المعاينات", viewingsTotal],
    ["الطلبات إلى معاينات", pct(viewingsTotal, leads)],
    ...(sales ? [["المبيعات المؤكدة", sales._count], ["قيمة المبيعات", num(sales._sum.totalPriceIqd)], ["صافي العمولة", num(sales._sum.netCommissionIqd)], ["حصة الشركة", num(sales._sum.companyShareIqd)]] : []),
    [],
    ["القناة (طلبات الإعلانات)", "العدد"],
    ...byChannel.map((c) => [c.channel ? channelLabel[c.channel] : "غير محدد", c._count._all]),
    [],
    ["المصدر", "العدد"],
    ...bySource.map((s) => [sourceLabel[s.source], s._count._all]),
    [],
    ["حالة المعاينة", "العدد"],
    ...viewings.map((v) => [viewingStatusLabel[v.status], v._count._all]),
    [],
    ["أفضل الإعلانات", "المشاهدات", "الطلبات"],
    ...top.sort((x, y) => y.viewsCount + y._count.leads - (x.viewsCount + x._count.leads)).slice(0, 5).map((l) => [l.titleAr, l.viewsCount, l._count.leads]),
  ];
  return csvResponse("analytics-summary.csv", rows);
}
