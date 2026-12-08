// Self-check for the commission engine. Run: pnpm test
import assert from "node:assert/strict";
import { computeTotals } from "../src/lib/commission";

// 200M sale, 2% commission = 4M; admin fee 10% = 400k; net = 3.6M.
const t = computeTotals({
  totalPriceIqd: 200_000_000,
  commissionPct: 2,
  adminFeePct: 10,
  kickbackPct: 0,
  splits: [
    { role: "MANAGER", percentage: 10, baseMode: "REMAINDER" }, // listed first, must sort after agents
    { role: "AGENT", percentage: 40, baseMode: "TOTAL" }, // 40% of 3.6M = 1.44M, remainder 2.16M
    { role: "AGENT", percentage: 50, baseMode: "REMAINDER" }, // 50% of 2.16M = 1.08M, remainder 1.08M
  ],
});
assert.equal(t.commissionIqd, 4_000_000);
assert.equal(t.netCommissionIqd, 3_600_000);
assert.deepEqual(t.splits.map((s) => s.role), ["AGENT", "AGENT", "MANAGER"]);
assert.deepEqual(t.splits.map((s) => s.amountIqd), [1_440_000, 1_080_000, 108_000]);
assert.equal(t.companyShareIqd, 972_000);
assert.equal(t.error, null);

// Typed amount overrides the % and the % is recomputed from it.
const o = computeTotals({
  totalPriceIqd: 100_000_000, commissionPct: 1, adminFeePct: 0, kickbackPct: 0,
  splits: [{ role: "AGENT", percentage: 0, baseMode: "TOTAL", amountOverride: 250_000 }],
});
assert.equal(o.splits[0].percentage, 25);

// Over-allocation is reported, not silently clamped.
const bad = computeTotals({
  totalPriceIqd: 100_000_000, commissionPct: 1, adminFeePct: 0, kickbackPct: 0,
  splits: [{ role: "AGENT", percentage: 120, baseMode: "TOTAL" }],
});
assert.equal(bad.error, "agents_exceed_pool");

console.log("commission engine: all checks passed");

// Top-up joins the pool only when topupAffectsPool; kickback is a % of commission.
// 200M, 2% = 4M; admin 10% = 400k; top-up 0.5% of price = 1M; kickback 5% of commission = 200k.
const base = { totalPriceIqd: 200_000_000, commissionPct: 2, adminFeePct: 10, topupPct: 0.5, kickbackPct: 5, splits: [{ role: "AGENT" as const, percentage: 50, baseMode: "TOTAL" as const }] };
const inPool = computeTotals({ ...base, topupAffectsPool: true });
assert.equal(inPool.topupIqd, 1_000_000);
assert.equal(inPool.kickbackIqd, 200_000);
assert.equal(inPool.netCommissionIqd, 4_000_000 - 400_000 + 1_000_000 - 200_000); // 4.4M
assert.equal(inPool.splits[0].amountIqd, 2_200_000);
assert.equal(inPool.companyShareIqd, 2_200_000);
const outPool = computeTotals({ ...base, topupAffectsPool: false });
assert.equal(outPool.topupIqd, 1_000_000); // still computed, paid to its recipient
assert.equal(outPool.netCommissionIqd, 3_400_000);

// Typed amounts override commission / admin fee / top-up / kickback and the % is recomputed.
const ov = computeTotals({
  totalPriceIqd: 100_000_000, commissionPct: 0, commissionIqdOverride: 2_500_000, adminFeePct: 0, adminFeeIqdOverride: 250_000,
  topupPct: 0, topupIqdOverride: 500_000, topupAffectsPool: true, kickbackPct: 0, kickbackIqdOverride: 125_000, splits: [],
});
assert.equal(ov.commissionPct, 2.5);
assert.equal(ov.adminFeePct, 10);
assert.equal(ov.topupPct, 0.5);
assert.equal(ov.kickbackPct, 5);
assert.equal(ov.netCommissionIqd, 2_500_000 - 250_000 + 500_000 - 125_000);
assert.equal(ov.companyShareIqd, ov.netCommissionIqd);

console.log("top-up / kickback / overrides: all checks passed");

// Per-row split edit rule: a paid row can change but not vanish or drop below its payments.
import { checkSplitEdits, exceedsDue } from "../src/lib/commission";
const ex = [{ id: "a", paidIqd: 500_000 }, { id: "b", paidIqd: 0 }];
assert.equal(checkSplitEdits(ex, [{ id: "a", amountIqd: 600_000 }]), null); // b (unpaid) removed: fine
assert.equal(checkSplitEdits(ex, [{ id: "b", amountIqd: 1 }])?.error, "split_has_payments");
assert.equal(checkSplitEdits(ex, [{ id: "a", amountIqd: 400_000 }, { id: "b", amountIqd: 1 }])?.error, "split_below_paid");
assert.equal(checkSplitEdits(ex, [{ id: "a", amountIqd: 500_000 }, { amountIqd: 9 }]), null); // exactly paid + a new row
// Receipts / payments capped at what is due.
assert.equal(exceedsDue(3_000_000, 600_000, 3_600_000), false);
assert.equal(exceedsDue(3_000_000, 600_001, 3_600_000), true);
// OWNER_CASHBACK is a non-agent row: taken after agents from the post-agents remainder.
const cb = computeTotals({
  totalPriceIqd: 100_000_000, commissionPct: 2, adminFeePct: 0, kickbackPct: 0,
  splits: [{ role: "OWNER_CASHBACK", recipientName: "المشتري", percentage: 10, baseMode: "REMAINDER" }, { role: "AGENT", percentage: 50, baseMode: "TOTAL" }],
});
assert.deepEqual(cb.splits.map((s) => [s.role, s.amountIqd]), [["AGENT", 1_000_000], ["OWNER_CASHBACK", 100_000]]);
assert.equal(cb.companyShareIqd, 900_000);
console.log("split edit rule / caps / cashback: all checks passed");
