// The commission waterfall: price → commission → deductions → net pool → each share → company.
// Pure presentational, used by the live form preview (client) and the sale page (server).
import type { BaseMode, SplitRole } from "@prisma/client";
import { Num, cx } from "@/components/ui";
import { fmtNum, fmtUsd } from "@/lib/money";
import { baseModeLabel, splitRoleLabel } from "@/lib/labels";

export interface WaterfallData {
  totalPriceIqd: number;
  fx: number;
  commissionPct: number;
  commissionIqd: number;
  adminFeePct: number;
  adminFeeIqd: number;
  topupPct: number;
  topupIqd: number;
  topupAffectsPool: boolean;
  topupName?: string | null;
  kickbackPct: number;
  kickbackIqd: number;
  kickbackName?: string | null;
  netCommissionIqd: number;
  companyShareIqd: number;
  splits: { name: string; role: SplitRole; baseMode: BaseMode; percentage: number; baseIqd: number; amountIqd: number }[];
}

const MANAGEMENT: SplitRole[] = ["MANAGER", "TEAM_LEADER"];
const AGENT_SHADES = ["bg-petrol", "bg-petrol/70", "bg-petrol/45", "bg-petrol/30"];
const MGMT_SHADES = ["bg-petrolDeep", "bg-ink", "bg-ink/70"];
const OTHER_SHADES = ["bg-slate", "bg-slate/60", "bg-slate/35"];

/** Token colour per split: petrol shades for agents, deep/ink for management, slate for others. */
export function splitColors(splits: { role: SplitRole }[]) {
  const n = { a: 0, m: 0, o: 0 };
  return splits.map((s) =>
    s.role === "AGENT"
      ? AGENT_SHADES[n.a++ % AGENT_SHADES.length]
      : MANAGEMENT.includes(s.role)
        ? MGMT_SHADES[n.m++ % MGMT_SHADES.length]
        : OTHER_SHADES[n.o++ % OTHER_SHADES.length],
  );
}

const pct = (v: number) => `${Number(v.toFixed(2))}%`;

function Amount({ iqd, fx, strong, className }: { iqd: number; fx: number; strong?: boolean; className?: string }) {
  return (
    <span className={cx("shrink-0 text-end", className)}>
      <Num className={cx("block font-display", strong ? "text-title font-semibold text-ink" : "text-body font-medium text-ink")}>
        {fmtNum(iqd)} <span className="text-caption font-normal text-slate">د.ع</span>
      </Num>
      {fx > 0 && <Num className="block text-micro text-slate">{fmtUsd(iqd / fx)}</Num>}
    </span>
  );
}

export function Waterfall({ data, compact }: { data: WaterfallData; compact?: boolean }) {
  const colors = splitColors(data.splits);
  const net = data.netCommissionIqd;
  const share = (v: number) => (net > 0 ? Math.max(0, (v / net) * 100) : 0);

  return (
    <div className="space-y-5">
      <ol className="space-y-0.5">
        <Step label="سعر البيع" right={<Amount iqd={data.totalPriceIqd} fx={data.fx} />} />
        <Step label={<>العمولة <Num className="text-slate">{pct(data.commissionPct)}</Num></>} right={<Amount iqd={data.commissionIqd} fx={data.fx} />} />
        <Step minus label={<>رسوم إدارية <Num className="text-slate">{pct(data.adminFeePct)}</Num></>} right={<Amount iqd={data.adminFeeIqd} fx={data.fx} className={data.adminFeeIqd ? "" : "opacity-50"} />} />
        {data.topupIqd > 0 && data.topupAffectsPool && (
          <Step plus label={<>تعزيز المطوّر <Num className="text-slate">{pct(data.topupPct)}</Num> <span className="text-caption text-slate">من السعر</span></>} right={<Amount iqd={data.topupIqd} fx={data.fx} />} />
        )}
        <Step
          minus
          label={
            <>
              عمولة خارجية (Kickback) <Num className="text-slate">{pct(data.kickbackPct)}</Num>
              {data.kickbackName && data.kickbackIqd > 0 && <span className="text-caption text-slate"> · {data.kickbackName}</span>}
            </>
          }
          right={<Amount iqd={data.kickbackIqd} fx={data.fx} className={data.kickbackIqd ? "" : "opacity-50"} />}
        />
        <li className="!mt-2 flex items-center justify-between gap-3 rounded-s bg-petrol/[0.06] px-3 py-2.5">
          <span className="font-display font-semibold text-petrolDeep">صافي العمولة</span>
          <Amount iqd={net} fx={data.fx} strong />
        </li>
        {data.topupIqd > 0 && !data.topupAffectsPool && (
          <li className="px-3 pt-2 text-caption text-slate">
            تعزيز المطوّر <Num className="text-ink">{fmtNum(data.topupIqd)}</Num> د.ع خارج الصافي، يُدفع مباشرة إلى {data.topupName || "مستلمه"}.
          </li>
        )}
      </ol>

      {/* Stacked distribution bar */}
      <div>
        <div className="flex h-3.5 overflow-hidden rounded-full bg-paper" role="img" aria-label="توزيع صافي العمولة">
          {data.splits.map((s, i) => (
            <div key={i} className={cx("h-full border-e border-surface transition-[width] duration-300", colors[i])} style={{ width: `${share(s.amountIqd)}%` }} title={`${s.name}: ${fmtNum(s.amountIqd)}`} />
          ))}
          <div className="h-full bg-gain transition-[width] duration-300" style={{ width: `${share(data.companyShareIqd)}%` }} title="حصة الشركة" />
        </div>
        <div className="mt-1.5 flex justify-between text-micro text-slate">
          <span>الحصص</span>
          <span>حصة الشركة <Num>{pct(share(data.companyShareIqd))}</Num></span>
        </div>
      </div>

      <ul className="divide-y divide-line/70">
        {data.splits.length === 0 && (
          <li className="py-3 text-caption text-slate">لا توجد حصص بعد. كامل الصافي يذهب للشركة.</li>
        )}
        {data.splits.map((s, i) => (
          <li key={i} className="flex items-center gap-3 py-2.5">
            <span className={cx("size-2.5 shrink-0 rounded-full", colors[i])} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-ink">
                {s.name || <span className="text-slate">بلا اسم</span>}{" "}
                <span className="text-caption font-normal text-slate">· {splitRoleLabel[s.role]}</span>
              </p>
              {!compact && (
                <p className="text-caption text-slate">
                  <Num>{pct(s.percentage)}</Num> {baseModeLabel[s.baseMode]} · الأساس <Num>{fmtNum(s.baseIqd)}</Num>
                </p>
              )}
            </div>
            <Amount iqd={s.amountIqd} fx={data.fx} />
          </li>
        ))}
        <li className="flex items-center gap-3 pt-3">
          <span className="size-2.5 shrink-0 rounded-full bg-gain" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-display font-semibold text-gain">حصة الشركة</p>
            <p className="text-caption text-slate">ما يتبقى من الصافي بعد كل الحصص</p>
          </div>
          <Amount iqd={data.companyShareIqd} fx={data.fx} strong className="[&_bdi:first-child]:text-gain" />
        </li>
      </ul>
    </div>
  );
}

function Step({ label, right, minus, plus }: { label: React.ReactNode; right: React.ReactNode; minus?: boolean; plus?: boolean }) {
  return (
    <li className="flex items-center justify-between gap-3 px-3 py-1.5">
      <span className={cx("text-body", minus ? "text-slate" : "text-ink")}>
        {minus && <span className="me-1 text-flag" aria-hidden>−</span>}
        {plus && <span className="me-1 text-gain" aria-hidden>+</span>}
        {label}
      </span>
      {right}
    </li>
  );
}
