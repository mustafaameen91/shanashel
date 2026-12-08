// Commission engine, ported from LoamFinance (via Lintel). Pure: runs on the server when a
// sale is saved and in the browser for the live preview, so both always agree.
//
// pool (net) = commission − admin fee (+ developer top-up when it joins the pool) − kickback
//   commission = % of total price     admin fee = % of commission
//   top-up     = % of total price     kickback  = % of commission
// Phase 1, agents cascade: each agent takes % of the full pool (TOTAL) or of the running
//          remainder (REMAINDER); the remainder shrinks after each agent.
// Phase 2, everyone else (managers, team leaders, partners…) does NOT cascade: each takes %
//          of the full pool (TOTAL) or of the fixed post-agents remainder (REMAINDER).
// What is left is the company's share. Any typed amount overrides its % and the stored % is
// recomputed from amount/base so the two agree on reload (Lintel's resolvePair).

import type { BaseMode, SplitRole } from "@prisma/client";
import { round2 } from "./money";

export interface SplitInput {
  userId?: string | null;
  recipientName?: string | null;
  role: SplitRole;
  percentage: number;
  baseMode: BaseMode;
  amountOverride?: number | null;
}

export interface TotalsInput {
  totalPriceIqd: number;
  commissionPct: number;
  commissionIqdOverride?: number | null;
  adminFeePct: number;
  adminFeeIqdOverride?: number | null;
  topupPct?: number;
  topupIqdOverride?: number | null;
  topupAffectsPool?: boolean;
  kickbackPct: number;
  kickbackIqdOverride?: number | null;
  splits: SplitInput[];
}

export interface ComputedSplit extends SplitInput {
  position: number;
  baseIqd: number;
  amountIqd: number;
}

export interface Totals {
  commissionIqd: number;
  commissionPct: number;
  adminFeeIqd: number;
  adminFeePct: number;
  topupIqd: number;
  topupPct: number;
  kickbackIqd: number;
  kickbackPct: number;
  netCommissionIqd: number;
  splits: ComputedSplit[];
  companyShareIqd: number;
  error: null | "agents_exceed_pool" | "others_exceed_remainder";
}

/** (pct, override) → the amount and % the system stores. */
export function resolvePair(base: number, pct: number, override?: number | null) {
  if (override != null && !Number.isNaN(override)) {
    const amount = round2(override);
    const actual = base > 0 ? round2((amount / base) * 100) : pct;
    return { amount, pct: Math.min(actual, 9999.99) };
  }
  return { amount: round2(base * (pct / 100)), pct };
}

const ORDER: SplitRole[] = ["AGENT", "MANAGER", "TEAM_LEADER"];
export function sortCanonical<T extends { role: SplitRole }>(splits: T[]): T[] {
  const rest = splits.filter((s) => !ORDER.includes(s.role));
  return [...ORDER.flatMap((r) => splits.filter((s) => s.role === r)), ...rest];
}

export function computeTotals(input: TotalsInput): Totals {
  const total = input.totalPriceIqd;
  const commission = resolvePair(total, input.commissionPct, input.commissionIqdOverride);
  const adminFee = resolvePair(commission.amount, input.adminFeePct, input.adminFeeIqdOverride);
  const topup = resolvePair(total, input.topupPct ?? 0, input.topupIqdOverride);
  const kickback = resolvePair(commission.amount, input.kickbackPct, input.kickbackIqdOverride);
  const net = round2(commission.amount - adminFee.amount + (input.topupAffectsPool ? topup.amount : 0) - kickback.amount);

  const sorted = sortCanonical(input.splits);
  let remaining = net;
  const agents = sorted
    .filter((s) => s.role === "AGENT")
    .map((s) => {
      const base = s.baseMode === "TOTAL" ? net : remaining;
      const r = resolvePair(base, s.percentage, s.amountOverride);
      remaining = round2(remaining - r.amount);
      return { ...s, percentage: r.pct, baseIqd: base, amountIqd: r.amount };
    });

  const postAgents = remaining;
  let left = postAgents;
  const others = sorted
    .filter((s) => s.role !== "AGENT")
    .map((s) => {
      const base = s.baseMode === "TOTAL" ? net : postAgents;
      const r = resolvePair(base, s.percentage, s.amountOverride);
      left = round2(left - r.amount);
      return { ...s, percentage: r.pct, baseIqd: base, amountIqd: r.amount };
    });

  const splits = [...agents, ...others].map((s, i) => ({ ...s, position: i + 1 }));
  const distributed = round2(splits.reduce((a, s) => a + s.amountIqd, 0));

  return {
    commissionIqd: commission.amount,
    commissionPct: commission.pct,
    adminFeeIqd: adminFee.amount,
    adminFeePct: adminFee.pct,
    topupIqd: topup.amount,
    topupPct: topup.pct,
    kickbackIqd: kickback.amount,
    kickbackPct: kickback.pct,
    netCommissionIqd: net,
    splits,
    companyShareIqd: round2(net - distributed),
    error: remaining < -0.01 ? "agents_exceed_pool" : left < -0.01 ? "others_exceed_remainder" : null,
  };
}

/** What the developer transfers as commission: commission minus its admin deduction. */
export const expectedDevCommission = (commissionIqd: number, adminFeeIqd: number) => round2(commissionIqd - adminFeeIqd);

export const commissionErrorLabel = {
  agents_exceed_pool: "حصص الوكلاء أكبر من صافي العمولة",
  others_exceed_remainder: "حصص الإدارة والشركاء أكبر من المتبقي بعد الوكلاء",
} as const;

/**
 * Per-row split edit rule (Lintel writeSplits): rows are matched by id, so their payments
 * survive an edit. A row with payments may change, but never be removed or drop below
 * what was already paid to it.
 */
export function checkSplitEdits(
  existing: { id: string; paidIqd: number }[],
  next: { id?: string | null; amountIqd: number }[],
): null | { error: "split_has_payments" | "split_below_paid"; id: string; paidIqd: number } {
  const byId = new Map(next.filter((s) => s.id).map((s) => [s.id!, s]));
  for (const e of existing) {
    if (e.paidIqd <= 0) continue;
    const n = byId.get(e.id);
    if (!n) return { error: "split_has_payments", id: e.id, paidIqd: e.paidIqd };
    if (e.paidIqd > n.amountIqd + 0.01) return { error: "split_below_paid", id: e.id, paidIqd: e.paidIqd };
  }
  return null;
}

/** Money already received/paid plus a new amount must stay within what is due (over_receipt / overpayment). */
export const exceedsDue = (soFar: number, adding: number, due: number) => round2(soFar + adding) > round2(due) + 0.01;
