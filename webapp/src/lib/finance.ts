import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { num, round2 } from "./money";

/**
 * Cash box. CashEntry holds only what a person types in (manual IN / OUT). Commission
 * money is derived at read time from CommissionReceipt (developer paid us), SplitPayment
 * (we paid a recipient) and the sale's top-up / kickback snapshots, so editing a sale can
 * never leave the box out of sync. movementsSql() is that union and the single definition
 * every box number (balance, opening, statement, source totals) is computed from.
 * Only CONFIRMED sales count; drafts never touch the box.
 */
export const CASH_SOURCES = ["manualIn", "manualOut", "commission", "topup", "payout", "kickback"] as const;
export type CashSource = (typeof CASH_SOURCES)[number];
export type CashFilter = { direction?: "IN" | "OUT"; src?: CashSource };

/** Every movement of the box, scoped to one agency on EVERY branch. Wrap as derived table `m`. */
function movementsSql(a: string) {
  return Prisma.sql`
    SELECT IF(ce.direction = 'IN', 'manualIn', 'manualOut') AS src, ce.id AS srcId, ce.entryDate AS onDate, ce.createdAt AS createdAt,
           ce.direction AS direction, ce.amountIqd AS amountIqd,
           -- rows saved before USD tracking have amountUsd = 0: derive from the stored rate
           IF(ce.amountUsd = 0, ROUND(ce.amountIqd / NULLIF(ce.fxRateIqdPerUsd, 0), 2), ce.amountUsd) AS amountUsd,
           cc.name AS label, ce.description AS description, COALESCE(ce.counterpartyName, cu.name) AS counterparty,
           ce.method AS method, NULL AS saleId, NULL AS saleRef, p.nameAr AS projectName, ce.receiptFile AS receiptUrl
      FROM \`CashEntry\` ce
      JOIN \`CashCategory\` cc ON cc.id = ce.categoryId
      LEFT JOIN \`User\` cu ON cu.id = ce.counterpartyUserId
      LEFT JOIN \`Project\` p ON p.id = ce.projectId
     WHERE ce.agencyId = ${a}
    UNION ALL
    SELECT 'commission', cr.id, cr.receivedOn, cr.createdAt, 'IN', cr.amountIqd, ROUND(cr.amountIqd / NULLIF(s.fxRateIqdPerUsd, 0), 2),
           NULL, cr.notes, d.name, cr.method, s.id, s.refNo, p.nameAr, NULL
      FROM \`CommissionReceipt\` cr
      JOIN \`Sale\` s ON s.id = cr.saleId
      LEFT JOIN \`Project\` p ON p.id = s.projectId
      LEFT JOIN \`Developer\` d ON d.id = p.developerId
     WHERE cr.agencyId = ${a} AND s.agencyId = ${a} AND s.status = 'CONFIRMED'
    UNION ALL
    SELECT 'topup', s.id, s.topupReceivedOn, s.updatedAt, 'IN', s.topupReceivedIqd, ROUND(s.topupReceivedIqd / NULLIF(s.fxRateIqdPerUsd, 0), 2),
           NULL, NULL, COALESCE(s.topupName, d.name), s.topupMethod, s.id, s.refNo, p.nameAr, NULL
      FROM \`Sale\` s
      LEFT JOIN \`Project\` p ON p.id = s.projectId
      LEFT JOIN \`Developer\` d ON d.id = p.developerId
     WHERE s.agencyId = ${a} AND s.status = 'CONFIRMED' AND s.topupAffectsPool = 1
       AND s.topupReceivedIqd > 0 AND s.topupReceivedOn IS NOT NULL
    UNION ALL
    SELECT 'payout', sp.id, sp.paidOn, sp.createdAt, 'OUT', sp.amountIqd, ROUND(sp.amountIqd / NULLIF(s.fxRateIqdPerUsd, 0), 2),
           NULL, sp.notes, COALESCE(u.name, cs.recipientName), sp.method, s.id, s.refNo, p.nameAr, cs.receiptFile
      FROM \`SplitPayment\` sp
      JOIN \`CommissionSplit\` cs ON cs.id = sp.splitId
      JOIN \`Sale\` s ON s.id = cs.saleId
      LEFT JOIN \`Project\` p ON p.id = s.projectId
      LEFT JOIN \`User\` u ON u.id = cs.userId
     WHERE sp.agencyId = ${a} AND s.agencyId = ${a} AND s.status = 'CONFIRMED'
    UNION ALL
    SELECT 'kickback', s.id, s.kickbackPaidOn, s.updatedAt, 'OUT', s.kickbackPaidIqd, ROUND(s.kickbackPaidIqd / NULLIF(s.fxRateIqdPerUsd, 0), 2),
           NULL, NULL, s.kickbackName, s.kickbackMethod, s.id, s.refNo, p.nameAr, NULL
      FROM \`Sale\` s
      LEFT JOIN \`Project\` p ON p.id = s.projectId
     WHERE s.agencyId = ${a} AND s.status = 'CONFIRMED' AND s.kickbackPaidIqd > 0 AND s.kickbackPaidOn IS NOT NULL
  `;
}

const ymd = (d: Date) => d.toISOString().slice(0, 10);

/** Range + kind conditions on `m`. Dates are inclusive calendar days (YYYY-MM-DD or Date). */
function conds(o: CashFilter & { from?: Date | string; to?: Date | string; before?: Date | string }) {
  const day = (d: Date | string) => (typeof d === "string" ? d : ymd(d));
  const c: Prisma.Sql[] = [];
  if (o.direction) c.push(Prisma.sql`m.direction = ${o.direction}`);
  if (o.src) c.push(Prisma.sql`m.src = ${o.src}`);
  if (o.from) c.push(Prisma.sql`m.onDate >= ${day(o.from)}`);
  if (o.to) c.push(Prisma.sql`m.onDate <= ${day(o.to)}`);
  if (o.before) c.push(Prisma.sql`m.onDate < ${day(o.before)}`);
  return c.length ? Prisma.sql`WHERE ${Prisma.join(c, " AND ")}` : Prisma.empty;
}

type SumRow = { src: CashSource; direction: "IN" | "OUT"; iqd: unknown; usd: unknown; cnt: unknown };

/** Totals per source for a range (or all time). Feeds the balance, the opening and the source cards. */
export async function cashSums(agencyId: string, o: CashFilter & { from?: Date | string; to?: Date | string; before?: Date | string } = {}) {
  const rows = await prisma.$queryRaw<SumRow[]>(Prisma.sql`
    SELECT m.src AS src, m.direction AS direction, SUM(m.amountIqd) AS iqd, SUM(m.amountUsd) AS usd, COUNT(*) AS cnt
      FROM (${movementsSql(agencyId)}) m ${conds(o)} GROUP BY m.src, m.direction`);
  const bySrc = Object.fromEntries(CASH_SOURCES.map((s) => [s, { iqd: 0, usd: 0, count: 0 }])) as Record<CashSource, { iqd: number; usd: number; count: number }>;
  let inIqd = 0, outIqd = 0, inUsd = 0, outUsd = 0;
  for (const r of rows) {
    const iqd = round2(num(r.iqd)), usd = round2(num(r.usd));
    bySrc[r.src] = { iqd, usd, count: Number(r.cnt) };
    if (r.direction === "IN") { inIqd += iqd; inUsd += usd; } else { outIqd += iqd; outUsd += usd; }
  }
  return {
    bySrc,
    inIqd: round2(inIqd),
    outIqd: round2(outIqd),
    netIqd: round2(inIqd - outIqd),
    netUsd: round2(inUsd - outUsd),
    count: rows.reduce((t, r) => t + Number(r.cnt), 0),
  };
}

/**
 * Cash box balance (IQD), derived at read time so it can never drift from sales:
 *   manual IN + developer commission receipts + developer top-up received (when it joins the pool)
 * − manual OUT − commission split payments − kickbacks paid.
 * `until` is inclusive. A direction/source filter gives the balance of that slice only
 * (used for the statement's recomputed opening balance).
 */
export async function cashBalance(agencyId: string, until?: Date, filter: CashFilter = {}) {
  return (await cashBalanceBoth(agencyId, until, filter)).iqd;
}

/** Same as cashBalance, plus the USD equivalent (each movement converted at its own rate). */
export async function cashBalanceBoth(agencyId: string, until?: Date, filter: CashFilter = {}) {
  const s = await cashSums(agencyId, { ...filter, to: until });
  return { iqd: s.netIqd, usd: s.netUsd };
}

export type CashMovement = {
  src: CashSource;
  srcId: string;
  onDate: Date;
  direction: "IN" | "OUT";
  amountIqd: number;
  amountUsd: number;
  label: string | null;
  description: string | null;
  counterparty: string | null;
  method: string | null;
  saleId: string | null;
  saleRef: string | null;
  projectName: string | null;
  receiptUrl: string | null;
};

/** Statement rows for a range, chronological. */
export async function cashMovements(agencyId: string, o: CashFilter & { from?: Date | string; to?: Date | string }): Promise<CashMovement[]> {
  const rows = await prisma.$queryRaw<Record<string, unknown>[]>(Prisma.sql`
    SELECT m.* FROM (${movementsSql(agencyId)}) m ${conds(o)} ORDER BY m.onDate ASC, m.createdAt ASC, m.srcId ASC`);
  return rows.map((r) => ({
    src: r.src as CashSource,
    srcId: String(r.srcId),
    onDate: r.onDate as Date,
    direction: r.direction as "IN" | "OUT",
    amountIqd: round2(num(r.amountIqd)),
    amountUsd: round2(num(r.amountUsd)),
    label: (r.label as string) ?? null,
    description: (r.description as string) ?? null,
    counterparty: (r.counterparty as string) ?? null,
    method: (r.method as string) ?? null,
    saleId: (r.saleId as string) ?? null,
    saleRef: (r.saleRef as string) ?? null,
    projectName: (r.projectName as string) ?? null,
    receiptUrl: (r.receiptUrl as string) ?? null,
  }));
}

/** Accrual view: the company's share of commission on CONFIRMED sales dated in the range. */
export async function companyShareAccrual(agencyId: string, from: Date, to: Date) {
  const r = await prisma.sale.aggregate({
    where: { agencyId, status: "CONFIRMED", saleDate: { gte: from, lte: to } },
    _sum: { companyShareIqd: true },
  });
  return round2(num(r._sum.companyShareIqd));
}

// ── Exchange rates (per agency) ─────────────────────────────────────────────

/** Latest IQD-per-USD rate of the agency, or null when none was ever set. */
export async function latestFxRate(agencyId: string) {
  const r = await prisma.fxRate.findFirst({ where: { agencyId }, orderBy: { rateDate: "desc" } });
  return r ? { rate: num(r.iqdPerUsd), date: r.rateDate } : null;
}

/** explicit → agency rate on/before the date → agency latest → null. */
export async function resolveFxRate(agencyId: string, onDate: Date, explicit?: number | null) {
  if (explicit && explicit > 0) return explicit;
  const before = await prisma.fxRate.findFirst({ where: { agencyId, rateDate: { lte: onDate } }, orderBy: { rateDate: "desc" } });
  if (before) return num(before.iqdPerUsd);
  return (await latestFxRate(agencyId))?.rate ?? null;
}
