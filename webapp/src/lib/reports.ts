import "server-only";
// Report loaders, ported from Lintel server/src/modules/reports.ts (+ dashboard.ts).
// Every finance number counts CONFIRMED sales only. Volumes for one office are small,
// so rows are loaded per agency and aggregated in JS (tenant filter in one place).
// shortcut: in-memory aggregation; move to SQL groupBy past ~50k sales/leads.
import type { EmploymentType, Prisma, Role, SplitRole, Track } from "@prisma/client";
import { prisma } from "./db";
import { currentUser } from "./session";
import { num, round2 } from "./money";
import { roleLabel, employmentLabel, moneyStatusLabel, splitRoleLabel } from "./labels";
import { agencyLetterhead, docPage, esc, pIqd } from "./finance-docs/shared";
import { renderPdf, pdfResponse } from "./pdf";

const EPS = 0.01;
const AGENT_ROLES: Role[] = ["AGENT", "RENTAL_AGENT"];

// ── Date ranges ─────────────────────────────────────────────────────────────

export type Range = { from?: string; to?: string };
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** ?from=YYYY-MM-DD&to=YYYY-MM-DD, invalid values dropped; from/to swapped if reversed. */
export function parseRange(sp: Record<string, string | string[] | undefined> | URLSearchParams): Range {
  const get = (k: string) => (sp instanceof URLSearchParams ? sp.get(k) : sp[k]);
  const pick = (k: string) => {
    const v = get(k);
    return typeof v === "string" && DAY_RE.test(v) && !Number.isNaN(Date.parse(v)) ? v : undefined;
  };
  let from = pick("from");
  let to = pick("to");
  if (from && to && from > to) [from, to] = [to, from];
  return { from, to };
}

/** For @db.Date columns (saleDate, paidOn): UTC midnight. */
export function dateWhere(r: Range): Prisma.DateTimeNullableFilter | undefined {
  if (!r.from && !r.to) return undefined;
  return { ...(r.from ? { gte: new Date(r.from) } : {}), ...(r.to ? { lte: new Date(r.to) } : {}) };
}
/** For timestamps (createdAt, closedAt): the office's whole local days. */
export function timeWhere(r: Range): Prisma.DateTimeFilter | undefined {
  if (!r.from && !r.to) return undefined;
  return {
    ...(r.from ? { gte: new Date(`${r.from}T00:00:00`) } : {}),
    ...(r.to ? { lte: new Date(`${r.to}T23:59:59.999`) } : {}),
  };
}
export const rangeLabel = (r: Range) => (r.from || r.to ? `${r.from ?? "البداية"} إلى ${r.to ?? "اليوم"}` : "كل الفترات");
export const rangeQuery = (r: Range) => new URLSearchParams(Object.entries(r).filter(([, v]) => v) as [string, string][]).toString();
export const ymd = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);

// ── Confirmed sales ─────────────────────────────────────────────────────────

const saleSelect = {
  id: true,
  refNo: true,
  saleDate: true,
  totalPriceIqd: true,
  fxRateIqdPerUsd: true,
  commissionIqd: true,
  adminFeeIqd: true,
  netCommissionIqd: true,
  companyShareIqd: true,
  devCommissionStatus: true,
  customer: { select: { id: true, name: true } },
  project: { select: { id: true, nameAr: true, developer: { select: { id: true, name: true } } } },
  splits: {
    select: {
      id: true, userId: true, recipientName: true, role: true, percentage: true, amountIqd: true, paidAt: true,
      user: { select: { id: true, name: true, role: true, employmentType: true } },
      payments: { select: { id: true, amountIqd: true, paidOn: true, method: true, notes: true }, orderBy: { paidOn: "asc" } },
    },
    orderBy: { position: "asc" },
  },
} satisfies Prisma.SaleSelect;

export type LoadedSale = Prisma.SaleGetPayload<{ select: typeof saleSelect }>;
type LoadedSplit = LoadedSale["splits"][number];

export function loadConfirmedSales(agencyId: string, where: Prisma.SaleWhereInput = {}): Promise<LoadedSale[]> {
  return prisma.sale.findMany({
    where: { ...where, agencyId, status: "CONFIRMED" },
    select: saleSelect,
    orderBy: [{ saleDate: "desc" }, { createdAt: "desc" }],
  });
}

const splitPaid = (s: LoadedSplit) => round2(s.payments.reduce((a, p) => a + num(p.amountIqd), 0));
const usd = (iqd: number, fx: unknown) => (num(fx) > 0 ? round2(iqd / num(fx)) : 0);

export function saleRow(s: LoadedSale) {
  return {
    id: s.id,
    refNo: s.refNo,
    saleDate: ymd(s.saleDate),
    customerName: s.customer.name,
    projectName: s.project?.nameAr ?? null,
    developerName: s.project?.developer.name ?? null,
    totalPriceIqd: num(s.totalPriceIqd),
    netCommissionIqd: num(s.netCommissionIqd),
    netCommissionUsd: usd(num(s.netCommissionIqd), s.fxRateIqdPerUsd),
    companyRemainingIqd: num(s.companyShareIqd),
    devCommissionStatus: s.devCommissionStatus,
  };
}
export type SaleRow = ReturnType<typeof saleRow>;

export function saleTotals(rows: SaleRow[]) {
  return rows.reduce(
    (a, r) => ({
      salesCount: a.salesCount + 1,
      totalPriceIqd: round2(a.totalPriceIqd + r.totalPriceIqd),
      netCommissionIqd: round2(a.netCommissionIqd + r.netCommissionIqd),
      netCommissionUsd: round2(a.netCommissionUsd + r.netCommissionUsd),
      companyRemainingIqd: round2(a.companyRemainingIqd + r.companyRemainingIqd),
    }),
    { salesCount: 0, totalPriceIqd: 0, netCommissionIqd: 0, netCommissionUsd: 0, companyRemainingIqd: 0 },
  );
}

export type PersonAgg = {
  userId: string; name: string; role: Role; employmentType: EmploymentType;
  salesCount: number; totalIqd: number; paidIqd: number; unpaidIqd: number;
};

/** Commission per person (people with a record) over a set of sales. */
export function aggregatePeople(sales: LoadedSale[], keep: (u: NonNullable<LoadedSplit["user"]>) => boolean = () => true): PersonAgg[] {
  const map = new Map<string, PersonAgg & { _sales: Set<string> }>();
  for (const sale of sales)
    for (const sp of sale.splits) {
      if (!sp.user || !keep(sp.user)) continue;
      const cur = map.get(sp.user.id) ?? {
        userId: sp.user.id, name: sp.user.name, role: sp.user.role, employmentType: sp.user.employmentType,
        salesCount: 0, totalIqd: 0, paidIqd: 0, unpaidIqd: 0, _sales: new Set<string>(),
      };
      cur._sales.add(sale.id);
      cur.totalIqd = round2(cur.totalIqd + num(sp.amountIqd));
      cur.paidIqd = round2(cur.paidIqd + Math.min(splitPaid(sp), num(sp.amountIqd)));
      map.set(sp.user.id, cur);
    }
  return [...map.values()]
    .map(({ _sales, ...p }) => ({ ...p, salesCount: _sales.size, unpaidIqd: round2(p.totalIqd - p.paidIqd) }))
    .sort((a, b) => b.totalIqd - a.totalIqd);
}

export function peopleTotals(items: PersonAgg[]) {
  return items.reduce(
    (a, r) => ({
      peopleCount: a.peopleCount + 1,
      salesCount: a.salesCount + r.salesCount,
      totalIqd: round2(a.totalIqd + r.totalIqd),
      paidIqd: round2(a.paidIqd + r.paidIqd),
      unpaidIqd: round2(a.unpaidIqd + r.unpaidIqd),
    }),
    { peopleCount: 0, salesCount: 0, totalIqd: 0, paidIqd: 0, unpaidIqd: 0 },
  );
}

// ── General report ──────────────────────────────────────────────────────────

export const CATEGORIES = { sales: "المبيعات", all: "كل الأشخاص", employees: "الموظفون", freelancers: "المستقلون", manager: "الإدارة" } as const;
export type Category = keyof typeof CATEGORIES;
export const parseCategory = (v: unknown): Category => (typeof v === "string" && v in CATEGORIES ? (v as Category) : "sales");

export async function loadGeneral(agencyId: string, r: Range, category: Category) {
  const sales = await loadConfirmedSales(agencyId, { saleDate: dateWhere(r) });
  const items = sales.map(saleRow);
  const keep = (u: NonNullable<LoadedSplit["user"]>) => {
    if (category === "employees") return AGENT_ROLES.includes(u.role) && u.employmentType !== "FREELANCER";
    if (category === "freelancers") return u.employmentType === "FREELANCER";
    if (category === "manager") return u.role === "AGENCY_OWNER" || u.role === "MANAGER";
    return true;
  };
  const people = category === "sales" ? [] : aggregatePeople(sales, keep);
  return { items, totals: saleTotals(items), people, peopleTotals: peopleTotals(people) };
}

// ── Project report ──────────────────────────────────────────────────────────

export async function loadProjectReport(agencyId: string, r: Range, f: { projectId?: string; developerId?: string; includeAgents: boolean }) {
  const where: Prisma.SaleWhereInput = { saleDate: dateWhere(r) };
  let scope: { kind: "project" | "developer"; name: string; developerName?: string } | null = null;
  if (f.projectId) {
    const p = await prisma.project.findFirst({ where: { id: f.projectId, agencyId }, include: { developer: true } });
    if (p) {
      scope = { kind: "project", name: p.nameAr, developerName: p.developer.name };
      where.projectId = p.id;
    }
  }
  if (!scope && f.developerId) {
    const d = await prisma.developer.findFirst({ where: { id: f.developerId, agencyId } });
    if (d) {
      scope = { kind: "developer", name: d.name };
      where.project = { developerId: d.id };
    }
  }
  if (!scope) return null;
  const sales = await loadConfirmedSales(agencyId, where);
  const items = sales.map(saleRow);
  return { scope, items, totals: saleTotals(items), agents: f.includeAgents ? aggregatePeople(sales) : [] };
}

// ── Outstanding ─────────────────────────────────────────────────────────────

export async function loadOutstanding(agencyId: string, employmentType?: EmploymentType) {
  const sales = await loadConfirmedSales(agencyId);
  type Row = {
    key: string; userId: string | null; name: string; role: Role | null; employmentType: EmploymentType | null;
    outstandingIqd: number;
    splits: { splitId: string; saleId: string; refNo: string | null; saleDate: string | null; customerName: string; projectName: string | null; role: SplitRole; amountIqd: number; paidIqd: number; remainingIqd: number }[];
  };
  const map = new Map<string, Row>();
  for (const sale of sales)
    for (const sp of sale.splits) {
      const paid = splitPaid(sp);
      const remaining = round2(num(sp.amountIqd) - paid);
      if (remaining <= EPS) continue;
      if (employmentType && sp.user?.employmentType !== employmentType) continue;
      const key = sp.userId ?? `name:${sp.recipientName ?? "-"}`;
      const cur = map.get(key) ?? {
        key, userId: sp.userId, name: sp.user?.name ?? sp.recipientName ?? "مستفيد", role: sp.user?.role ?? null,
        employmentType: sp.user?.employmentType ?? null, outstandingIqd: 0, splits: [],
      };
      cur.outstandingIqd = round2(cur.outstandingIqd + remaining);
      cur.splits.push({
        splitId: sp.id, saleId: sale.id, refNo: sale.refNo, saleDate: ymd(sale.saleDate), customerName: sale.customer.name,
        projectName: sale.project?.nameAr ?? null, role: sp.role, amountIqd: num(sp.amountIqd), paidIqd: paid, remainingIqd: remaining,
      });
      map.set(key, cur);
    }
  const items = [...map.values()].sort((a, b) => b.outstandingIqd - a.outstandingIqd);
  return {
    items,
    totals: {
      people: items.length,
      splits: items.reduce((a, r) => a + r.splits.length, 0),
      outstandingIqd: round2(items.reduce((a, r) => a + r.outstandingIqd, 0)),
    },
  };
}

// ── Monthly ─────────────────────────────────────────────────────────────────

export async function availableYears(agencyId: string) {
  const rows = await prisma.sale.findMany({ where: { agencyId, status: "CONFIRMED", saleDate: { not: null } }, select: { saleDate: true } });
  const years = new Set(rows.map((r) => r.saleDate!.getUTCFullYear()));
  years.add(new Date().getFullYear());
  return [...years].sort((a, b) => b - a);
}

export type MonthlyCommissionRow = {
  ym: string; salesCount: number; totalPriceIqd: number; netCommissionIqd: number;
  agentsIqd: number; managerIqd: number; teamLeaderIqd: number; othersIqd: number; companyRemainingIqd: number;
};
const emptyMonth = (ym: string): MonthlyCommissionRow => ({ ym, salesCount: 0, totalPriceIqd: 0, netCommissionIqd: 0, agentsIqd: 0, managerIqd: 0, teamLeaderIqd: 0, othersIqd: 0, companyRemainingIqd: 0 });

/** One row per month in `months` (YYYY-MM, ascending), zeros where no sales. Company = net − every split. */
export function monthlyCommissionRows(sales: LoadedSale[], months: string[]): MonthlyCommissionRow[] {
  const rows = new Map(months.map((m) => [m, emptyMonth(m)]));
  for (const s of sales) {
    const cur = s.saleDate && rows.get(ymd(s.saleDate)!.slice(0, 7));
    if (!cur) continue;
    cur.salesCount += 1;
    cur.totalPriceIqd = round2(cur.totalPriceIqd + num(s.totalPriceIqd));
    cur.netCommissionIqd = round2(cur.netCommissionIqd + num(s.netCommissionIqd));
    for (const sp of s.splits) {
      const a = num(sp.amountIqd);
      if (sp.role === "AGENT") cur.agentsIqd = round2(cur.agentsIqd + a);
      else if (sp.role === "MANAGER") cur.managerIqd = round2(cur.managerIqd + a);
      else if (sp.role === "TEAM_LEADER") cur.teamLeaderIqd = round2(cur.teamLeaderIqd + a);
      else cur.othersIqd = round2(cur.othersIqd + a);
    }
    cur.companyRemainingIqd = round2(cur.netCommissionIqd - cur.agentsIqd - cur.managerIqd - cur.teamLeaderIqd - cur.othersIqd);
  }
  return [...rows.values()];
}

export function monthlyByProject(sales: LoadedSale[]) {
  const rows = new Map<string, { ym: string; projectName: string; salesCount: number; totalPriceIqd: number; netCommissionIqd: number; companyRemainingIqd: number }>();
  for (const s of sales) {
    if (!s.saleDate) continue;
    const ym = ymd(s.saleDate)!.slice(0, 7);
    const key = `${ym}|${s.project?.id ?? "-"}`;
    const cur = rows.get(key) ?? { ym, projectName: s.project?.nameAr ?? "بدون مشروع", salesCount: 0, totalPriceIqd: 0, netCommissionIqd: 0, companyRemainingIqd: 0 };
    cur.salesCount += 1;
    cur.totalPriceIqd = round2(cur.totalPriceIqd + num(s.totalPriceIqd));
    cur.netCommissionIqd = round2(cur.netCommissionIqd + num(s.netCommissionIqd));
    cur.companyRemainingIqd = round2(cur.companyRemainingIqd + num(s.companyShareIqd));
    rows.set(key, cur);
  }
  return [...rows.values()].sort((a, b) => (a.ym === b.ym ? a.projectName.localeCompare(b.projectName, "ar") : b.ym.localeCompare(a.ym)));
}

export const monthsOfYear = (y: number) => Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, "0")}`);
export const lastMonths = (n: number, now = new Date()) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(now.getFullYear(), now.getMonth() - (n - 1) + i, 1));
    return d.toISOString().slice(0, 7);
  });
export const monthName = (ym: string, long = false) =>
  new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { month: long ? "long" : "short", ...(long ? { year: "numeric" } : {}), timeZone: "UTC" }).format(new Date(`${ym}-01`));

// ── Targets ─────────────────────────────────────────────────────────────────

const periodBounds = (period: string) => {
  const [y, m] = period.split("-").map(Number);
  return { gte: new Date(Date.UTC(y, m - 1, 1)), lt: new Date(Date.UTC(y, m, 1)) };
};

/** Target vs achieved (distinct CONFIRMED sales with an AGENT split for the person), same rule as /app/targets. */
export async function targetProgress(agencyId: string, period: string, userId?: string) {
  const [targets, splits] = await Promise.all([
    prisma.monthlyTarget.findMany({ where: { agencyId, period, ...(userId ? { userId } : {}) }, include: { user: { select: { id: true, name: true, isActive: true } } } }),
    prisma.commissionSplit.findMany({
      where: { agencyId, role: "AGENT", userId: userId ?? { not: null }, sale: { status: "CONFIRMED", saleDate: periodBounds(period) } },
      select: { userId: true, saleId: true },
    }),
  ]);
  const achieved = new Map<string, Set<string>>();
  for (const s of splits) achieved.set(s.userId!, (achieved.get(s.userId!) ?? new Set()).add(s.saleId));
  return {
    rows: targets
      .filter((t) => t.user.isActive)
      .map((t) => ({ userId: t.userId, name: t.user.name, targetCount: t.targetCount, achievedCount: achieved.get(t.userId)?.size ?? 0 }))
      .sort((a, b) => b.achievedCount / Math.max(1, b.targetCount) - a.achievedCount / Math.max(1, a.targetCount)),
    achieved,
  };
}

// ── Team (CRM) ──────────────────────────────────────────────────────────────

const closedAtOf = (l: { closedAt: Date | null; updatedAt: Date }) => l.closedAt ?? l.updatedAt;
const inWindow = (d: Date, w?: Prisma.DateTimeFilter) => !w || ((!w.gte || d >= (w.gte as Date)) && (!w.lte || d <= (w.lte as Date)));

/**
 * Per person, for leads created in the window (closings by close date):
 * leads, converted (created in window and now won), open + pipeline value (Lead.valueIqd on open leads),
 * won / lost closed in window + won value, conversion = won / (won + lost), bounces = SLA_TIMEOUT
 * reassignments away from the person, activities authored, SLA on-time %, avg response.
 */
export async function loadTeam(agencyId: string, r: Range, track?: Track) {
  const w = timeWhere(r);
  const trackWhere = track ? { track } : {};
  const [users, leads, closed, acts, bounces] = await Promise.all([
    prisma.user.findMany({
      where: { agencyId, isActive: true, role: { in: track === "SALE" ? ["AGENCY_OWNER", "MANAGER", "AGENT"] : track === "RENT" ? ["AGENCY_OWNER", "MANAGER", "RENTAL_AGENT"] : ["AGENCY_OWNER", "MANAGER", "AGENT", "RENTAL_AGENT"] } },
      select: { id: true, name: true, role: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.lead.findMany({
      where: { agencyId, ...trackWhere, createdAt: w },
      select: { agentId: true, valueIqd: true, slaDueAt: true, respondedAt: true, responseTimeSeconds: true, stage: { select: { isWon: true, isLost: true } } },
    }),
    prisma.lead.findMany({
      where: { agencyId, ...trackWhere, stage: { OR: [{ isWon: true }, { isLost: true }] }, ...(w ? { OR: [{ closedAt: w }, { closedAt: null, updatedAt: w }] } : {}) },
      select: { agentId: true, valueIqd: true, closedAt: true, updatedAt: true, stage: { select: { isWon: true } } },
    }),
    prisma.activity.groupBy({ by: ["authorId"], where: { agencyId, createdAt: w, type: { notIn: ["SYSTEM", "STAGE_CHANGE", "ASSIGNMENT"] } }, _count: { _all: true } }),
    prisma.leadReassignment.groupBy({ by: ["fromUserId"], where: { agencyId, reason: "SLA_TIMEOUT", createdAt: w, ...(track ? { lead: { track } } : {}) }, _count: { _all: true } }),
  ]);
  const actMap = new Map(acts.map((a) => [a.authorId, a._count._all]));
  const bounceMap = new Map(bounces.map((b) => [b.fromUserId, b._count._all]));
  const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : null);

  const rows = users.map((u) => {
    const mine = leads.filter((l) => l.agentId === u.id);
    const open = mine.filter((l) => !l.stage.isWon && !l.stage.isLost);
    const cl = closed.filter((l) => l.agentId === u.id && inWindow(closedAtOf(l), w));
    const won = cl.filter((l) => l.stage.isWon);
    const lost = cl.length - won.length;
    const withSla = mine.filter((l) => l.slaDueAt);
    const onTime = withSla.filter((l) => l.respondedAt && l.respondedAt <= l.slaDueAt!).length;
    const resp = mine.flatMap((l) => (l.responseTimeSeconds != null ? [l.responseTimeSeconds] : []));
    return {
      id: u.id,
      name: u.name,
      role: u.role,
      leads: mine.length,
      converted: mine.filter((l) => l.stage.isWon).length,
      conversion: pct(won.length, won.length + lost),
      open: open.length,
      won: won.length,
      lost,
      pipelineValue: open.reduce((a, l) => a + num(l.valueIqd), 0),
      wonValue: won.reduce((a, l) => a + num(l.valueIqd), 0),
      bounces: bounceMap.get(u.id) ?? 0,
      activities: actMap.get(u.id) ?? 0,
      slaPct: pct(onTime, withSla.length),
      avgResponse: resp.length ? Math.round(resp.reduce((a, b) => a + b, 0) / resp.length) : null,
    };
  });
  const sum = (k: "leads" | "converted" | "open" | "won" | "lost" | "pipelineValue" | "wonValue" | "bounces" | "activities") => rows.reduce((a, x) => a + x[k], 0);
  const totals = {
    leads: sum("leads"), converted: sum("converted"), open: sum("open"), won: sum("won"), lost: sum("lost"),
    pipelineValue: sum("pipelineValue"), wonValue: sum("wonValue"), bounces: sum("bounces"), activities: sum("activities"),
    conversion: pct(sum("won"), sum("won") + sum("lost")),
    unassigned: leads.filter((l) => !l.agentId).length,
  };
  return { rows, totals };
}

export const fmtSeconds = (s: number | null) => {
  if (s == null) return "-";
  const m = Math.round(s / 60);
  return m < 60 ? `${m} د` : `${Math.floor(m / 60)} س ${m % 60} د`;
};

// ── Person profile ──────────────────────────────────────────────────────────

export async function loadPersonFinance(agencyId: string, id: string, r: Range) {
  const sales = await loadConfirmedSales(agencyId, { saleDate: dateWhere(r), splits: { some: { userId: id } } });
  const items: {
    saleId: string; splitId: string; refNo: string | null; saleDate: string | null; customerName: string; projectName: string | null;
    totalPriceIqd: number; role: SplitRole; percentage: number; amountIqd: number; paidIqd: number; remainingIqd: number; fullyPaid: boolean;
  }[] = [];
  const payments: { id: string; paidOn: string | null; amountIqd: number; method: string; notes: string | null; refNo: string | null; saleId: string }[] = [];
  for (const s of sales)
    for (const sp of s.splits) {
      if (sp.userId !== id) continue;
      const paid = splitPaid(sp);
      const remaining = round2(Math.max(0, num(sp.amountIqd) - paid));
      items.push({
        saleId: s.id, splitId: sp.id, refNo: s.refNo, saleDate: ymd(s.saleDate), customerName: s.customer.name, projectName: s.project?.nameAr ?? null,
        totalPriceIqd: num(s.totalPriceIqd), role: sp.role, percentage: num(sp.percentage), amountIqd: num(sp.amountIqd),
        paidIqd: paid, remainingIqd: remaining, fullyPaid: remaining <= EPS,
      });
      for (const p of sp.payments) payments.push({ id: p.id, paidOn: ymd(p.paidOn), amountIqd: num(p.amountIqd), method: p.method, notes: p.notes, refNo: s.refNo, saleId: s.id });
    }
  payments.sort((a, b) => (b.paidOn ?? "").localeCompare(a.paidOn ?? ""));
  const stats = {
    totalSales: new Set(items.map((x) => x.saleId)).size,
    totalIqd: round2(items.reduce((a, x) => a + x.amountIqd, 0)),
    paidIqd: round2(items.reduce((a, x) => a + Math.min(x.paidIqd, x.amountIqd), 0)),
    remainingIqd: round2(items.reduce((a, x) => a + x.remainingIqd, 0)),
    paidCount: items.filter((x) => x.fullyPaid).length,
    unpaidCount: items.filter((x) => !x.fullyPaid).length,
  };
  // Target history: this month and the five before (achieved even without a target).
  const periods = lastMonths(6);
  const [targets, achieved] = await Promise.all([
    prisma.monthlyTarget.findMany({ where: { agencyId, userId: id, period: { in: periods } } }),
    prisma.commissionSplit.findMany({
      where: { agencyId, userId: id, role: "AGENT", sale: { status: "CONFIRMED", saleDate: { gte: periodBounds(periods[0]).gte, lt: periodBounds(periods[5]).lt } } },
      select: { saleId: true, sale: { select: { saleDate: true } } },
    }),
  ]);
  const targetHistory = periods.map((p) => ({
    period: p,
    targetCount: targets.find((t) => t.period === p)?.targetCount ?? null,
    achievedCount: new Set(achieved.filter((a) => ymd(a.sale.saleDate)?.startsWith(p)).map((a) => a.saleId)).size,
  }));
  return { items, payments, stats, targetHistory };
}

export async function loadPersonCrm(agencyId: string, id: string, r: Range) {
  const w = timeWhere(r);
  const [leads, closed, activities, bounces, recent] = await Promise.all([
    prisma.lead.findMany({ where: { agencyId, agentId: id, createdAt: w }, select: { valueIqd: true, stage: { select: { isWon: true, isLost: true } } } }),
    prisma.lead.findMany({
      where: { agencyId, agentId: id, stage: { OR: [{ isWon: true }, { isLost: true }] }, ...(w ? { OR: [{ closedAt: w }, { closedAt: null, updatedAt: w }] } : {}) },
      select: { valueIqd: true, stage: { select: { isWon: true } } },
    }),
    prisma.activity.count({ where: { agencyId, authorId: id, createdAt: w, type: { notIn: ["SYSTEM", "STAGE_CHANGE", "ASSIGNMENT"] } } }),
    prisma.leadReassignment.count({ where: { agencyId, fromUserId: id, reason: "SLA_TIMEOUT", createdAt: w } }),
    prisma.lead.findMany({
      where: { agencyId, agentId: id },
      orderBy: { updatedAt: "desc" },
      take: 8,
      select: { id: true, track: true, valueIqd: true, updatedAt: true, client: { select: { name: true } }, stage: { select: { name: true, color: true, isWon: true, isLost: true } } },
    }),
  ]);
  const won = closed.filter((l) => l.stage.isWon);
  const lost = closed.length - won.length;
  const open = leads.filter((l) => !l.stage.isWon && !l.stage.isLost);
  return {
    leads: leads.length,
    won: won.length,
    lost,
    conversion: won.length + lost > 0 ? Math.round((won.length / (won.length + lost)) * 100) : null,
    open: open.length,
    pipelineValue: open.reduce((a, l) => a + num(l.valueIqd), 0),
    wonValue: won.reduce((a, l) => a + num(l.valueIqd), 0),
    activities,
    bounces,
    recent: recent.map((l) => ({ ...l, valueIqd: l.valueIqd == null ? null : num(l.valueIqd) })),
  };
}

// ── Route handler helpers ───────────────────────────────────────────────────

/** Auth for export route handlers: the signed-in agency user with one of `roles`, else null. */
export async function exportUser(roles: Role[]) {
  const u = await currentUser();
  if (!u || !u.agencyId || !u.agency || u.agency.status === "SUSPENDED" || !roles.includes(u.role)) return null;
  return u as typeof u & { agencyId: string };
}
export const forbidden = () => new Response("غير مسموح", { status: 403 });

/** CSV with a UTF-8 BOM so Arabic opens correctly in Excel. */
export function csvResponse(filename: string, rows: unknown[][]) {
  const q = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return new Response(`﻿${rows.map((r) => r.map(q).join(",")).join("\r\n")}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "private, no-store",
    },
  });
}

export type PdfCol = { header: string; key: string; money?: boolean; num?: boolean };
export type PdfSection = { title?: string; cols: PdfCol[]; rows: Record<string, unknown>[]; totals?: Record<string, unknown> };

/** A report PDF on the agency letterhead: KPI boxes + tables. */
export async function reportPdf(agencyId: string, opts: { title: string; subtitle: string; stats: [string, string][]; sections: PdfSection[]; filename: string; landscape?: boolean }) {
  const cell = (v: unknown, c: PdfCol) => (c.money ? pIqd(v ?? 0) : c.num ? esc(Number(v ?? 0).toLocaleString("en-US")) : esc(v ?? "-"));
  const table = (s: PdfSection) => {
    const cls = (c: PdfCol) => (c.money || c.num ? ' class="n"' : "");
    const head = s.cols.map((c) => `<th${cls(c)}>${esc(c.header)}</th>`).join("");
    const body = s.rows.length
      ? s.rows.map((r) => `<tr>${s.cols.map((c) => `<td${cls(c)}>${cell(r[c.key], c)}</td>`).join("")}</tr>`).join("")
      : `<tr><td colspan="${s.cols.length}" class="muted" style="text-align:center">لا توجد بيانات</td></tr>`;
    const foot = s.totals && s.rows.length ? `<tr class="total">${s.cols.map((c) => `<td${cls(c)}>${s.totals![c.key] == null ? "" : cell(s.totals![c.key], c)}</td>`).join("")}</tr>` : "";
    return `${s.title ? `<h2>${esc(s.title)}</h2>` : ""}<table><thead><tr>${head}</tr></thead><tbody>${body}${foot}</tbody></table>`;
  };
  const stats = opts.stats.length
    ? `<div class="grid3" style="grid-template-columns:repeat(4,1fr);margin-top:14px">${opts.stats.map(([k, v]) => `<div class="box"><h3>${esc(k)}</h3><div class="big num" style="font-family:'IBM Plex Sans Arabic'">${esc(v)}</div></div>`).join("")}</div>`
    : "";
  const body = `<p class="muted" style="margin:10px 0 0">${esc(opts.subtitle)}</p>${stats}${opts.sections.map(table).join("")}`;
  const html = await docPage(await agencyLetterhead(agencyId), { title: opts.title, date: new Date().toISOString().slice(0, 10) }, body, "table{margin-top:14px}");
  return pdfResponse(await renderPdf(html, { landscape: opts.landscape }), opts.filename, false);
}

// ── Export columns shared by general / project reports ─────────────────────

export const SALE_COLS = [
  { header: "المرجع", key: "refNo", width: 14 },
  { header: "التاريخ", key: "saleDate", width: 13 },
  { header: "الزبون", key: "customerName", width: 24 },
  { header: "المشروع", key: "projectName", width: 20 },
  { header: "سعر البيع", key: "totalPriceIqd", width: 18, money: true },
  { header: "صافي العمولة", key: "netCommissionIqd", width: 18, money: true },
  { header: "صافي العمولة USD", key: "netCommissionUsd", width: 14, money: true },
  { header: "حصة الشركة", key: "companyRemainingIqd", width: 18, money: true },
  { header: "عمولة المطوّر", key: "dev", width: 16 },
];
export const PEOPLE_COLS = [
  { header: "الاسم", key: "name", width: 24 },
  { header: "الدور", key: "roleL", width: 16 },
  { header: "التوظيف", key: "empL", width: 12 },
  { header: "المبيعات", key: "salesCount", width: 10, num: true },
  { header: "الإجمالي", key: "totalIqd", width: 18, money: true },
  { header: "مدفوع", key: "paidIqd", width: 18, money: true },
  { header: "متبقٍ", key: "unpaidIqd", width: 18, money: true },
];
export const saleOut = (r: SaleRow) => ({ ...r, dev: moneyStatusLabel[r.devCommissionStatus] });
export const personOut = (p: PersonAgg) => ({ ...p, roleL: roleLabel[p.role], empL: employmentLabel[p.employmentType] });

export const L = { roleLabel, employmentLabel, moneyStatusLabel, splitRoleLabel };

// ── Cash box in/out for a window (same sources as cashBalance in lib/finance) ─

export async function cashTotals(agencyId: string, from: Date, to: Date) {
  const range = { gte: from, lte: to };
  const [manual, receipts, topups, payouts, kickbacks] = await Promise.all([
    prisma.cashEntry.groupBy({ by: ["direction"], where: { agencyId, entryDate: range }, _sum: { amountIqd: true } }),
    prisma.commissionReceipt.aggregate({ where: { agencyId, receivedOn: range, sale: { status: "CONFIRMED" } }, _sum: { amountIqd: true } }),
    prisma.sale.aggregate({ where: { agencyId, status: "CONFIRMED", topupAffectsPool: true, topupReceivedOn: range }, _sum: { topupReceivedIqd: true } }),
    prisma.splitPayment.aggregate({ where: { agencyId, paidOn: range, split: { sale: { status: "CONFIRMED" } } }, _sum: { amountIqd: true } }),
    prisma.sale.aggregate({ where: { agencyId, status: "CONFIRMED", kickbackPaidOn: range }, _sum: { kickbackPaidIqd: true } }),
  ]);
  const m = (d: "IN" | "OUT") => num(manual.find((x) => x.direction === d)?._sum.amountIqd);
  return {
    inIqd: round2(m("IN") + num(receipts._sum.amountIqd) + num(topups._sum.topupReceivedIqd)),
    outIqd: round2(m("OUT") + num(payouts._sum.amountIqd) + num(kickbacks._sum.kickbackPaidIqd)),
  };
}
