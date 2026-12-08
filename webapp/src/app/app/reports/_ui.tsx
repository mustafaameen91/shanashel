// Server-safe pieces shared by the report pages, people profile and analytics.
import Link from "next/link";
import { Download, FileText } from "lucide-react";
import { btn, cx, inputClass } from "@/components/ui";
import type { Range } from "@/lib/reports";

/** GET form with a custom from/to range. `keep` carries the page's other filters. */
export function RangeForm({
  action,
  range,
  keep = {},
  children,
}: {
  action: string;
  range: Range;
  keep?: Record<string, string | undefined>;
  children?: React.ReactNode;
}) {
  return (
    <form action={action} className="mb-6 flex flex-wrap items-end gap-3 rounded-[16px] bg-surface px-5 py-4 ring-1 ring-line/80">
      {Object.entries(keep).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      {children}
      <label className="block">
        <span className="mb-1.5 block text-caption font-medium text-ink">من تاريخ</span>
        <input type="date" name="from" defaultValue={range.from} className={cx(inputClass, "num w-40")} dir="ltr" />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-caption font-medium text-ink">إلى تاريخ</span>
        <input type="date" name="to" defaultValue={range.to} className={cx(inputClass, "num w-40")} dir="ltr" />
      </label>
      <button className={btn("secondary")}>تطبيق</button>
      {(range.from || range.to) && (
        <Link href={`${action}?${new URLSearchParams(Object.entries(keep).filter(([, v]) => v) as [string, string][])}`} className={btn("ghost")}>
          كل الفترات
        </Link>
      )}
    </form>
  );
}

/** Download links for a report's export route (plain <a> so the browser downloads). */
export function ExportLinks({ href, formats }: { href: string; formats: ("xlsx" | "pdf" | "csv")[] }) {
  const label = { xlsx: "Excel", pdf: "PDF", csv: "CSV" } as const;
  const sep = href.includes("?") ? "&" : "?";
  return (
    <>
      {formats.map((f) => (
        <a key={f} href={`${href}${sep}format=${f}`} className={btn("secondary")} download>
          {f === "pdf" ? <FileText className="size-4" /> : <Download className="size-4" />} تصدير {label[f]}
        </a>
      ))}
    </>
  );
}

/** Segmented links (filter chips) driven by a search param. */
export function Chips({ items, active }: { items: { key: string; label: string; href: string }[]; active: string }) {
  return (
    <nav className="flex flex-wrap rounded-s border border-line bg-surface p-0.5">
      {items.map((i) => (
        <Link
          key={i.key}
          href={i.href}
          aria-current={i.key === active ? "page" : undefined}
          className={cx(
            "whitespace-nowrap rounded-[calc(var(--radius-s)-2px)] px-3 py-1.5 text-caption transition-colors",
            i.key === active ? "bg-petrol font-medium text-white" : "text-slate hover:bg-petrol/5 hover:text-ink",
          )}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

export const qs = (params: Record<string, string | number | undefined | null>) =>
  new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== "").map(([k, v]) => [k, String(v)])).toString();
