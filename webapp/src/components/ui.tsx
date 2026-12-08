// Shared, server-safe UI kit. Every screen builds from these so the app reads as one system.
// Colours come only from token utilities (bg-petrol, text-slate…). Brass = verification only.
import Link from "next/link";
import clsx from "clsx";
import type { LucideIcon } from "lucide-react";
import { BadgeCheck, Inbox } from "lucide-react";
import { initials } from "@/lib/format";

export const cx = clsx;

// ── Page structure ─────────────────────────────────────────────────────────

export function PageHeader({
  title,
  description,
  actions,
  back,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className="mb-2 inline-block text-caption text-slate hover:text-petrol">
            → {back.label}
          </Link>
        )}
        <h1 className="text-displayL font-bold tracking-[-0.02em] text-ink">{title}</h1>
        {description && <p className="mt-1.5 max-w-3xl text-bodyL text-slate">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Card({
  title,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cx("overflow-hidden rounded-xl bg-surface shadow-card", className)}>
      {(title || actions) && (
        <div className="flex items-center justify-between gap-3 px-6 pb-1 pt-6">
          {title && <h2 className="font-display text-title font-semibold tracking-[-0.01em] text-ink">{title}</h2>}
          {actions}
        </div>
      )}
      <div className={/(^|\s)p-\d/.test(bodyClassName ?? "") ? bodyClassName : cx("px-6 pb-6 pt-4", bodyClassName)}>{children}</div>
    </section>
  );
}

/** A KPI. Optional delta is coloured gain/flag; never decorative. */
/** KPI tile with a gradient background. Colour cycles by position in its grid (see .stat in globals.css). */
export function Stat({
  label,
  value,
  hint,
  delta,
  icon: Icon,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  delta?: { value: string; positive: boolean };
  icon?: LucideIcon;
}) {
  return (
    <div className="stat relative isolate overflow-hidden rounded-xl p-6 text-white shadow-[0_12px_28px_-14px_rgba(15,31,28,0.45)]">
      {/* soft light orb for depth */}
      <span aria-hidden className="pointer-events-none absolute -end-10 -top-12 -z-10 size-40 rounded-full bg-white/15 blur-2xl" />
      <div className="flex items-start justify-between gap-3">
        <p className="text-body text-white/85">{label}</p>
        {Icon && (
          <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-white/18 ring-1 ring-inset ring-white/25 backdrop-blur-sm">
            <Icon className="size-5 text-white" strokeWidth={1.75} />
          </span>
        )}
      </div>
      <div className="mt-2 font-display text-[30px] font-semibold leading-10 tracking-[-0.02em] [&_*]:!text-white">{value}</div>
      {(hint || delta) && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-caption text-white/80 [&_*]:!text-inherit">
          {hint && <span>{hint}</span>}
          {delta && (
            <span className="num inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 font-medium !text-white">
              {delta.positive ? "↑" : "↓"} {delta.value.replace(/^[+-]/, "")}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// ── Badges ─────────────────────────────────────────────────────────────────

export type Tone = "neutral" | "petrol" | "gain" | "flag" | "ink" | "warn";
const toneClass: Record<Tone, string> = {
  neutral: "bg-slate/10 text-slate",
  petrol: "bg-petrol/10 text-petrol",
  gain: "bg-gain/10 text-gain",
  flag: "bg-flag/10 text-flag",
  ink: "bg-ink text-white",
  warn: "bg-flag/[0.07] text-flag/90 ring-1 ring-inset ring-flag/20",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-caption font-medium", toneClass[tone], className)}>
      {children}
    </span>
  );
}

/** The only place brass appears: a verified listing/agency. */
export function VerifiedSeal({ label = "موثَّق" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-caption font-medium text-brass">
      <BadgeCheck className="size-4" strokeWidth={2} /> {label}
    </span>
  );
}

// ── Buttons & links ────────────────────────────────────────────────────────

export type BtnVariant = "primary" | "secondary" | "ghost" | "danger";
export const btn = (variant: BtnVariant = "primary", size: "sm" | "md" = "md") =>
  cx(
    "inline-flex items-center justify-center gap-1.5 rounded-[12px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 whitespace-nowrap",
    size === "sm" ? "px-3 py-1.5 text-caption" : "px-4 py-2.5 text-body",
    variant === "primary" && "bg-gradient-to-l from-petrol to-emerald text-white shadow-[0_6px_16px_-8px_rgba(15,118,110,0.6)] hover:from-petrolDeep hover:to-petrol",
    variant === "secondary" && "bg-surface text-ink shadow-card ring-1 ring-line hover:ring-petrol/40 hover:text-petrol",
    variant === "ghost" && "text-slate hover:bg-ink/5 hover:text-ink",
    variant === "danger" && "border border-flag/30 bg-surface text-flag hover:bg-flag/5",
  );

export function LinkButton({
  href,
  variant = "primary",
  size = "md",
  children,
  className,
}: {
  href: string;
  variant?: BtnVariant;
  size?: "sm" | "md";
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link href={href} className={cx(btn(variant, size), className)}>
      {children}
    </Link>
  );
}

// ── People & numbers ───────────────────────────────────────────────────────

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  return (
    <span
      className={cx(
        "grid shrink-0 place-items-center rounded-full bg-petrol/10 font-display font-semibold text-petrolDeep",
        size === "sm" && "size-7 text-micro",
        size === "md" && "size-9 text-caption",
        size === "lg" && "size-14 text-title",
      )}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

/** Any number, price, phone or ref inside Arabic text. */
export function Num({ children, className }: { children: React.ReactNode; className?: string }) {
  return <bdi className={cx("num", className)}>{children}</bdi>;
}

// ── Tables ─────────────────────────────────────────────────────────────────

export function Table({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cx("overflow-x-auto rounded-xl bg-surface shadow-card", className)}>
      <table className="w-full min-w-[640px] border-collapse text-start text-body">{children}</table>
    </div>
  );
}
export function Th({ children, className }: { children?: React.ReactNode; className?: string }) {
  return (
    <th className={cx("whitespace-nowrap border-b border-line bg-paper/50 px-4 py-3.5 first:ps-6 last:pe-6 text-start text-caption font-medium text-slate", className)}>
      {children}
    </th>
  );
}
export function Td({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <td className={cx("whitespace-nowrap border-b border-line/60 px-4 py-3.5 first:ps-6 last:pe-6 align-middle", className)}>{children}</td>;
}

// ── Empty / error ──────────────────────────────────────────────────────────

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-petrol/8 text-petrol">
        <Icon className="size-5" strokeWidth={1.75} />
      </span>
      <p className="mt-4 font-display font-semibold text-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-caption text-slate">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

// ── Form fields (work inside server-action <form>s) ────────────────────────

export const inputClass =
  "w-full rounded-[12px] border border-line bg-surface px-3.5 py-2.5 text-body text-ink outline-none transition-colors placeholder:text-slate/60 focus:border-petrol focus:ring-2 focus:ring-petrol/15 disabled:bg-paper";

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1.5 block text-caption font-medium text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-micro text-slate">{hint}</span>}
    </label>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(inputClass, props.className)} />;
}
export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...props} className={cx(inputClass, "resize-y", props.className)} />;
}
/** Custom dropdown (no native popup). Same props as before: options, placeholder, name, defaultValue, value, onChange… */
export { Select } from "./select";

/** Tabs driven by a search param, rendered as links (server-friendly). */
export function Tabs({ items, active }: { items: { href: string; label: string; key: string; count?: number }[]; active: string }) {
  return (
    <nav className="mb-5 flex gap-1 overflow-x-auto border-b border-line">
      {items.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          className={cx(
            "-mb-px flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-body transition-colors",
            t.key === active ? "border-petrol font-medium text-petrol" : "border-transparent text-slate hover:text-ink",
          )}
        >
          {t.label}
          {t.count != null && <span className="num rounded-full bg-ink/5 px-1.5 text-micro text-slate">{t.count}</span>}
        </Link>
      ))}
    </nav>
  );
}
