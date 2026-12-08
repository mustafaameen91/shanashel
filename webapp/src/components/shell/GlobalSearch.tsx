"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Building, Building2, CornerDownLeft, HandCoins, Inbox, LoaderCircle, Search, User, X, type LucideIcon } from "lucide-react";
import type { SearchHit } from "@/app/api/search/route";
import { cx } from "../ui";

const noop = () => () => {};

const KIND: Record<SearchHit["kind"], { icon: LucideIcon; label: string }> = {
  client: { icon: User, label: "العملاء" },
  lead: { icon: Inbox, label: "الطلبات" },
  sale: { icon: HandCoins, label: "المبيعات" },
  listing: { icon: Building2, label: "الإعلانات" },
  project: { icon: Building, label: "المشاريع" },
};

/** ⌘K / Ctrl+K: debounced live search across the agency, role-scoped by /api/search. */
export function GlobalSearch({ placeholder }: { placeholder: string }) {
  const router = useRouter();
  const dlg = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setHits] = useState<SearchHit[]>([]);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const mac = useSyncExternalStore(noop, () => /mac|iphone|ipad/i.test(navigator.platform), () => true);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const ctl = useRef<AbortController>(undefined);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        show();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /** Debounced fetch; a newer keystroke cancels the older request. */
  function search(value: string) {
    setQ(value);
    clearTimeout(timer.current);
    ctl.current?.abort();
    const term = value.trim();
    if (term.length < 2) return setLoading(false);
    setLoading(true);
    const c = (ctl.current = new AbortController());
    timer.current = setTimeout(async () => {
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: c.signal, cache: "no-store" });
        if (!r.ok) throw new Error(String(r.status));
        setHits((await r.json()).items);
        setActive(0);
        setError(false);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setError(true);
      } finally {
        if (!c.signal.aborted) setLoading(false);
      }
    }, 250);
  }

  function show() {
    setOpen(true);
    requestAnimationFrame(() => {
      if (!dlg.current?.open) dlg.current?.showModal();
      input.current?.focus();
    });
  }
  function close() {
    dlg.current?.close();
  }
  function go(h: SearchHit | undefined) {
    if (!h) return;
    close();
    router.push(h.link);
  }
  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(i + 1, hits.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); go(hits[active]); }
  }

  useEffect(() => {
    document.getElementById(`gs-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const term = q.trim();
  const hits = term.length >= 2 ? results : [];
  return (
    <>
      <button
        type="button"
        onClick={show}
        className="relative hidden w-full max-w-md items-center gap-2 rounded-full border border-transparent bg-paper py-2 pe-3 ps-3 text-start text-body text-slate/80 transition-colors hover:border-petrol/30 sm:flex"
      >
        <Search className="size-4 shrink-0 text-slate" aria-hidden />
        <span className="flex-1 truncate">{placeholder}</span>
        <kbd dir="ltr" className="num rounded-s border border-line bg-surface px-1.5 py-px text-micro text-slate">{mac ? "⌘K" : "Ctrl K"}</kbd>
      </button>
      <button type="button" onClick={show} aria-label="بحث" className="grid size-9 place-items-center rounded-full text-slate hover:bg-ink/5 sm:hidden">
        <Search className="size-[19px]" />
      </button>

      <dialog
        ref={dlg}
        onClose={() => { setOpen(false); search(""); setHits([]); setError(false); }}
        onClick={(e) => e.target === dlg.current && close()}
        aria-label="بحث شامل"
        className="mx-auto mb-auto mt-[10vh] w-[calc(100vw-2rem)] max-w-xl overflow-hidden rounded-l border border-line bg-surface p-0 text-ink shadow-float backdrop:bg-ink/40 backdrop:backdrop-blur-[2px] open:animate-[rise_180ms_cubic-bezier(0.16,1,0.3,1)]"
      >
        {open && (
          <div onKeyDown={onKey}>
            <div className="flex items-center gap-3 border-b border-line px-4">
              {loading ? <LoaderCircle className="size-5 shrink-0 animate-spin text-slate" /> : <Search className="size-5 shrink-0 text-slate" aria-hidden />}
              <input
                ref={input}
                value={q}
                onChange={(e) => search(e.target.value)}
                placeholder="ابحث عن عميل، طلب، بيع، إعلان أو مشروع"
                aria-label="بحث"
                role="combobox"
                aria-expanded={hits.length > 0}
                aria-controls="gs-list"
                aria-activedescendant={hits.length ? `gs-${active}` : undefined}
                className="h-14 min-w-0 flex-1 bg-transparent text-bodyL text-ink outline-none placeholder:text-slate/60"
              />
              <button type="button" onClick={close} className="rounded-s p-1.5 text-slate hover:bg-ink/5" aria-label="إغلاق"><X className="size-4" /></button>
            </div>
            <div className="max-h-[55vh] overflow-y-auto">
              {term.length < 2 && <p className="px-5 py-8 text-center text-caption text-slate">اكتب حرفين على الأقل. يمكنك البحث بالاسم أو رقم الهاتف أو رقم المرجع.</p>}
              {term.length >= 2 && error && <p className="px-5 py-8 text-center text-caption text-flag">تعذّر البحث الآن. أعد المحاولة.</p>}
              {term.length >= 2 && !loading && !error && !hits.length && <p className="px-5 py-8 text-center text-caption text-slate">لا توجد نتائج لـ «{term}»</p>}
              {hits.length > 0 && (
                <ul id="gs-list" role="listbox" className="py-2">
                  {hits.map((h, i) => {
                    const k = KIND[h.kind];
                    const first = i === 0 || hits[i - 1].kind !== h.kind;
                    return (
                      <li key={`${h.kind}-${h.id}`} role="presentation">
                        {first && <p className="px-4 pb-1 pt-3 text-micro font-medium text-slate">{k.label}</p>}
                        <button
                          id={`gs-${i}`}
                          type="button"
                          role="option"
                          aria-selected={i === active}
                          onMouseMove={() => setActive(i)}
                          onClick={() => go(h)}
                          className={cx("flex w-full items-center gap-3 px-4 py-2.5 text-start", i === active && "bg-petrol/[0.07]")}
                        >
                          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-petrol/10 text-petrol"><k.icon className="size-4" strokeWidth={1.75} /></span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-body font-medium text-ink">{h.title}</span>
                            {h.subtitle && <bdi className="num block truncate text-caption text-slate">{h.subtitle}</bdi>}
                          </span>
                          {i === active && <CornerDownLeft className="size-4 shrink-0 text-slate" aria-hidden />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            <p className="flex items-center gap-4 border-t border-line bg-paper px-4 py-2 text-micro text-slate">
              <span><kbd className="num">↑ ↓</kbd> للتنقل</span>
              <span><kbd className="num">Enter</kbd> للفتح</span>
              <span><kbd className="num">Esc</kbd> للإغلاق</span>
            </p>
          </div>
        )}
      </dialog>
    </>
  );
}
