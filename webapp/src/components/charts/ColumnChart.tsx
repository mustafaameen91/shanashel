"use client";
// Single-series column chart (recharts). Plain numbers in, Arabic tooltip out.
// RTL: the category axis is reversed so time reads right-to-left, value axis sits on the right.
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmtCompact, fmtIqd, fmtNum } from "@/lib/money";

export type ColumnDatum = { label: string; value: number; hint?: string };

const fmt = (kind: "count" | "iqd", v: number) => (kind === "iqd" ? fmtIqd(v) : fmtNum(v));
// Axis ticks keep one decimal in millions so 4.5M does not round to a misleading "5 مليون".
const tick = (kind: "count" | "iqd", v: number) =>
  kind === "iqd" && Math.abs(v) >= 1e6 && Math.abs(v) < 1e9 ? `${Math.round(v / 1e5) / 10} مليون` : kind === "iqd" ? fmtCompact(v) : fmtNum(v);

export function ColumnChart({
  data,
  kind,
  seriesLabel,
  color = "var(--color-petrol)",
  height = 220,
}: {
  data: ColumnDatum[];
  kind: "count" | "iqd";
  seriesLabel: string;
  color?: string;
  height?: number;
}) {
  return (
    <div style={{ height }} role="img" aria-label={`${seriesLabel}: ${data.map((d) => `${d.label} ${fmt(kind, d.value)}`).join("، ")}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke="var(--color-line)" strokeDasharray="0" />
          <XAxis
            dataKey="label"
            reversed
            tickLine={false}
            axisLine={{ stroke: "var(--color-line)" }}
            tick={{ fill: "var(--color-slate)", fontSize: 12 }}
            interval="preserveStartEnd"
            minTickGap={8}
          />
          <YAxis
            orientation="right"
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            width={kind === "iqd" ? 80 : 32}
            tick={{ fill: "var(--color-slate)", fontSize: 12, textAnchor: "end" }}
            tickFormatter={(v: number) => tick(kind, v)}
          />
          <Tooltip
            cursor={{ fill: "var(--color-petrol)", fillOpacity: 0.06 }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0].payload as ColumnDatum;
              return (
                <div dir="rtl" className="rounded-s border border-line bg-surface px-3 py-2 text-caption shadow-float">
                  <p className="text-slate">{d.hint ?? d.label}</p>
                  <p className="mt-0.5 flex items-center gap-2">
                    <span className="inline-block h-0.5 w-3 rounded-full" style={{ background: color }} />
                    <bdi className="num font-display font-semibold text-ink">{fmt(kind, d.value)}</bdi>
                    <span className="text-slate">{seriesLabel}</span>
                  </p>
                </div>
              );
            }}
          />
          <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
