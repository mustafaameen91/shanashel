// Money helpers. Amounts live as Decimal/BigInt in the DB and as plain numbers in the UI.

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Prisma Decimal | BigInt | number | null -> number */
export const num = (v: unknown): number => (v == null ? 0 : Number(String(v)));

const intFmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** 125000000 -> "125,000,000" (Western digits in the dashboard). */
export const fmtNum = (v: unknown) => intFmt.format(num(v));
export const fmtIqd = (v: unknown) => `${intFmt.format(num(v))} د.ع`;
export const fmtUsd = (v: unknown) => `$${intFmt.format(num(v))}`;

/** Compact Arabic: 125000000 -> "125 مليون". */
export function fmtCompact(v: unknown) {
  const n = num(v);
  if (Math.abs(n) >= 1e9) return `${round2(n / 1e9)} مليار`;
  if (Math.abs(n) >= 1e6) return `${Math.round(n / 1e6)} مليون`;
  if (Math.abs(n) >= 1e3) return `${Math.round(n / 1e3)} ألف`;
  return intFmt.format(n);
}
