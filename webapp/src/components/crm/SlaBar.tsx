"use client";
// Live response-time bar: green, then warning at two thirds, red once the deadline passes. Ticks every 30s.
import { useEffect, useState } from "react";
import { cx } from "@/components/ui";

export function SlaBar({ start, due }: { start: string; due: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const t = window.setInterval(tick, 30_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(t);
    };
  }, []);
  const s = new Date(start).getTime();
  const d = new Date(due).getTime();
  const at = now ?? s; // first paint matches the server, then the clock takes over
  const pct = Math.min(100, Math.max(0, Math.round(((at - s) / Math.max(d - s, 60_000)) * 100)));
  const left = Math.ceil((d - at) / 60_000);
  const tone = left <= 0 ? "late" : pct >= 66 ? "warn" : "ok";
  return (
    <div className="flex min-w-[150px] items-center gap-2">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="مهلة الرد">
        <div className={cx("h-full rounded-full transition-[width] duration-500", tone === "ok" ? "bg-gain" : tone === "warn" ? "bg-flag/60" : "bg-flag")} style={{ width: `${tone === "late" ? 100 : pct}%` }} />
      </div>
      <span className={cx("whitespace-nowrap text-caption font-medium", tone === "ok" ? "text-gain" : "text-flag")}>
        {now == null ? "" : left <= 0 ? "انتهت المهلة" : <><bdi className="num">{left}</bdi> دقيقة متبقية</>}
      </span>
    </div>
  );
}
