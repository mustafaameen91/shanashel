"use client";
// Custom dropdown that replaces the native <select> popup everywhere.
// Drop-in compatible: keeps a hidden native <select> with the same name/value so FormData,
// `required`, `form.requestSubmit()` in onChange, and React onChange handlers all keep working.
import { Children, isValidElement, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";
import clsx from "clsx";

type Opt = { value: string; label: string; group?: string; disabled?: boolean };

export type SelectProps = Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "children"> & {
  options?: { value: string; label: string }[];
  placeholder?: string;
  children?: React.ReactNode;
};

/** Read <option>/<optgroup> children so existing markup keeps working. */
function readChildren(children: React.ReactNode, group?: string): Opt[] {
  const out: Opt[] = [];
  Children.forEach(children, (c) => {
    if (!isValidElement(c)) return;
    const p = c.props as { value?: unknown; children?: React.ReactNode; label?: string; disabled?: boolean };
    if (c.type === "option") {
      const label = Children.toArray(p.children).join("");
      out.push({ value: p.value == null ? label : String(p.value), label, group, disabled: p.disabled });
    } else if (c.type === "optgroup") {
      out.push(...readChildren(p.children, p.label));
    } else if (p.children) {
      out.push(...readChildren(p.children, group));
    }
  });
  return out;
}

const valueSetter = typeof window !== "undefined" ? Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set : undefined;

export function Select({ options, placeholder, children, className, value, defaultValue, onChange, disabled, ...rest }: SelectProps) {
  const opts = useMemo<Opt[]>(() => {
    const list: Opt[] = options ? options.map((o) => ({ ...o })) : readChildren(children);
    if (placeholder !== undefined && !list.some((o) => o.value === "")) list.unshift({ value: "", label: placeholder });
    return list;
  }, [options, children, placeholder]);

  const controlled = value !== undefined;
  const [inner, setInner] = useState(String(defaultValue ?? opts.find((o) => !o.disabled)?.value ?? ""));
  const current = controlled ? String(value ?? "") : inner;
  const selected = opts.find((o) => o.value === current);

  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; up: boolean } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const native = useRef<HTMLSelectElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const listId = useId();

  const filtered = q ? opts.filter((o) => o.label.toLowerCase().includes(q.toLowerCase())) : opts;
  const searchable = opts.length > 8;

  const place = () => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const up = window.innerHeight - r.bottom < 280 && r.top > window.innerHeight - r.bottom;
    setPos({ top: up ? r.top - 6 : r.bottom + 6, left: window.innerWidth - r.right, width: Math.max(r.width, 200), up }); // RTL: align right edges
  };
  useLayoutEffect(() => {
    if (!open) return;
    place();
    const onMove = () => place();
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!list.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const openMenu = () => {
    setQ("");
    setActive(Math.max(0, opts.findIndex((o) => o.value === current)));
    setOpen(true);
  };

  function choose(o: Opt) {
    if (o.disabled) return;
    setOpen(false);
    btn.current?.focus();
    if (o.value === current) return;
    if (!controlled) setInner(o.value);
    // Fire a real change event on the hidden select so React onChange + form logic run.
    const el = native.current;
    if (el && valueSetter) {
      valueSetter.call(el, o.value);
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  function onKey(e: React.KeyboardEvent) {
    if (!open && (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      openMenu();
      return;
    }
    if (!open) return;
    if (e.key === "Escape") return (e.preventDefault(), setOpen(false));
    if (e.key === "ArrowDown") return (e.preventDefault(), setActive((a) => Math.min(filtered.length - 1, a + 1)));
    if (e.key === "ArrowUp") return (e.preventDefault(), setActive((a) => Math.max(0, a - 1)));
    if (e.key === "Enter") {
      e.preventDefault();
      if (filtered[active]) choose(filtered[active]);
    }
  }

  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  return (
    <div className={clsx("relative w-full", className?.match(/(^|\s)!?w-\S+/g)?.join(" "))}>
      <select
        ref={native}
        {...rest}
        disabled={disabled}
        value={current}
        onChange={(e) => onChange?.(e)}
        tabIndex={-1}
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
      >
        {opts.map((o) => (
          <option key={o.value + o.label} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
      <button
        ref={btn}
        type="button"
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onKey}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={rest["aria-label"]}
        id={rest.id}
        className={clsx(
          "relative flex w-full items-center gap-2 rounded-[12px] border bg-surface py-2.5 pe-3 ps-3.5 text-start text-body outline-none transition-colors",
          "focus-visible:border-petrol focus-visible:ring-2 focus-visible:ring-petrol/15 disabled:cursor-not-allowed disabled:bg-paper disabled:text-slate",
          open ? "border-petrol ring-2 ring-petrol/15" : "border-line hover:border-petrol/40",
          className?.replace(/(^|\s)!?w-\S+/g, " "),
        )}
      >
        <span className={clsx("min-w-0 flex-1 truncate", (!selected || selected.value === "") && "text-slate/80")}>
          {selected?.label ?? placeholder ?? "اختر"}
        </span>
        <ChevronDown className={clsx("size-4 shrink-0 text-slate transition-transform duration-150", open && "rotate-180 text-petrol")} />
      </button>

      {open &&
        pos &&
        createPortal(
          <div
            ref={list}
            id={listId}
            role="listbox"
            dir="rtl"
            onKeyDown={onKey}
            style={{ position: "fixed", right: pos.left, width: pos.width, ...(pos.up ? { bottom: window.innerHeight - pos.top } : { top: pos.top }) }}
            className="z-[1000] overflow-hidden rounded-[16px] border border-line bg-surface p-1.5 shadow-float animate-[rise_140ms_cubic-bezier(0.16,1,0.3,1)]"
          >
            {searchable && (
              <div className="relative mb-1.5">
                <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate" />
                <input
                  autoFocus
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setActive(0);
                  }}
                  onKeyDown={onKey}
                  placeholder="بحث..."
                  className="w-full rounded-[10px] bg-paper py-2 pe-3 ps-9 text-caption outline-none focus:ring-2 focus:ring-petrol/15"
                />
              </div>
            )}
            <div className="max-h-64 overflow-y-auto">
              {filtered.length === 0 && <p className="px-3 py-2.5 text-caption text-slate">لا نتائج</p>}
              {filtered.map((o, i) => {
                const header = o.group && (i === 0 || filtered[i - 1].group !== o.group) ? o.group : null;
                const isSel = o.value === current;
                return (
                  <div key={o.value + o.label + i}>
                    {header && <p className="px-3 pb-1 pt-2 text-micro font-medium text-slate">{header}</p>}
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSel}
                      data-i={i}
                      disabled={o.disabled}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => choose(o)}
                      className={clsx(
                        "flex w-full items-center gap-2 rounded-[10px] px-3 py-2 text-start text-body transition-colors disabled:opacity-40",
                        i === active ? "bg-petrol/[0.08]" : "",
                        isSel ? "font-semibold text-petrol" : "text-ink",
                      )}
                    >
                      <span className="min-w-0 flex-1 truncate">{o.label}</span>
                      {isSel && <Check className="size-4 shrink-0" />}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
