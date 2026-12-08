"use client";
// Stacked column chart for commission buckets (recharts). Colours are token CSS vars with
// fixed per-bucket opacity, assigned by bucket identity (never by rank). The token set is
// one hue, so identity is carried by lightness steps + legend + tooltip + the table below.
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmtCompact, fmtIqd } from "@/lib/money";

export type StackSeries = { key: string; label: string; color: string; opacity?: number };

const tick = (v: number) => (Math.abs(v) >= 1e6 && Math.abs(v) < 1e9 ? `${Math.round(v / 1e5) / 10} مليون` : fmtCompact(v));

export function StackedColumnChart({
  data,
  series = COMMISSION_SERIES,
  height = 260,
  label,
}: {
  data: ({ label: string; hint?: string } & Record<string, number | string | undefined>)[];
  series?: StackSeries[];
  height?: number;
  label: string;
}) {
  return (
    <figure>
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-caption text-slate" aria-hidden>
        {series.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-3 rounded-[2px]" style={{ background: s.color, opacity: s.opacity ?? 1 }} />
            {s.label}
          </li>
        ))}
      </ul>
      <div
        style={{ height }}
        role="img"
        aria-label={`${label}: ${data.map((d) => `${d.label} ${series.map((s) => `${s.label} ${fmtIqd(Number(d[s.key] ?? 0))}`).join("، ")}`).join(" | ")}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke="var(--color-line)" />
            <XAxis dataKey="label" reversed tickLine={false} axisLine={{ stroke: "var(--color-line)" }} tick={{ fill: "var(--color-slate)", fontSize: 12 }} interval="preserveStartEnd" minTickGap={6} />
            <YAxis orientation="right" tickLine={false} axisLine={false} width={80} allowDecimals={false} tick={{ fill: "var(--color-slate)", fontSize: 12, textAnchor: "end" }} tickFormatter={tick} />
            <Tooltip
              cursor={{ fill: "var(--color-petrol)", fillOpacity: 0.06 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload as Record<string, number | string>;
                const total = series.reduce((a, s) => a + Number(d[s.key] ?? 0), 0);
                return (
                  <div dir="rtl" className="min-w-48 rounded-s border border-line bg-surface px-3 py-2 text-caption shadow-float">
                    <p className="mb-1 text-slate">{String(d.hint ?? d.label)}</p>
                    {[...series].reverse().map((s) => (
                      <p key={s.key} className="flex items-center justify-between gap-4">
                        <span className="flex items-center gap-1.5 text-slate">
                          <span className="inline-block h-2.5 w-3 rounded-[2px]" style={{ background: s.color, opacity: s.opacity ?? 1 }} />
                          {s.label}
                        </span>
                        <bdi className="num font-medium text-ink">{fmtIqd(Number(d[s.key] ?? 0))}</bdi>
                      </p>
                    ))}
                    <p className="mt-1 flex justify-between gap-4 border-t border-line pt-1">
                      <span className="text-slate">المجموع</span>
                      <bdi className="num font-display font-semibold text-ink">{fmtIqd(total)}</bdi>
                    </p>
                  </div>
                );
              }}
            />
            {series.map((s, i) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                stackId="a"
                fill={s.color}
                fillOpacity={s.opacity ?? 1}
                stroke="var(--color-surface)"
                strokeWidth={1}
                radius={i === series.length - 1 ? [4, 4, 0, 0] : 0}
                maxBarSize={24}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

/** Commission buckets, fixed order and colour (validated for adjacent separation). */
const COMMISSION_SERIES: StackSeries[] = [
  { key: "agentsIqd", label: "الوكلاء", color: "var(--color-petrol)" },
  { key: "managerIqd", label: "المدير", color: "var(--color-petrol)", opacity: 0.4 },
  { key: "teamLeaderIqd", label: "قائد الفريق", color: "var(--color-petrolDeep)" },
  { key: "othersIqd", label: "آخرون", color: "var(--color-slate)", opacity: 0.65 },
  { key: "companyRemainingIqd", label: "الشركة", color: "var(--color-ink)" },
];
