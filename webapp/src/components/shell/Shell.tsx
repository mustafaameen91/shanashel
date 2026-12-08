"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ChevronLeft, LogOut, Menu, Search, X, type LucideIcon, LayoutDashboard, Inbox, Columns3, Users, CalendarClock, Building2,
  HandCoins, Wallet, Landmark, Target, ChartColumn, UserCog, Settings2, Building, FileCheck2, MapPinCheck,
  LifeBuoy, Tags, History, KeyRound, ListChecks, ArrowUpFromLine, ArrowDownToLine, Coins, Users2, FileSpreadsheet,
  ChartPie, ReceiptText, CalendarRange, UserRound, Megaphone, Package, BarChart3, FileText, ArrowLeftRight,
} from "lucide-react";
import { cx } from "../ui";
import { initials } from "@/lib/format";
import { NotificationBell } from "./NotificationBell";
import { GlobalSearch } from "./GlobalSearch";
import { InstallButton } from "./InstallButton";

const ICONS = {
  LayoutDashboard, Inbox, Columns3, Users, CalendarClock, Building2, HandCoins, Wallet, Landmark, Target,
  ChartColumn, UserCog, Settings2, Building, FileCheck2, MapPinCheck, LifeBuoy, Tags, History, KeyRound, ListChecks,
  ArrowUpFromLine, ArrowDownToLine, Coins, Users2, FileSpreadsheet, ChartPie, ReceiptText, CalendarRange, UserRound,
  Megaphone, Package, BarChart3, FileText, ArrowLeftRight,
} satisfies Record<string, LucideIcon>;

export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; badge?: number; exact?: boolean };
export type NavGroup = { label?: string; items: NavItem[] };

const today = new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { weekday: "long", day: "numeric", month: "long" });

export function Shell({
  groups,
  user,
  workspace,
  search,
  signOut,
  children,
}: {
  groups: NavGroup[];
  user: { name: string; role: string };
  workspace: { name: string; tag: string };
  /** Where the top-bar search goes (GET with ?q=). */
  search: { action: string; placeholder: string; extra?: Record<string, string> };
  signOut: () => Promise<void>;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  useEffect(() => setDate(today.format(new Date())), []);
  const inAgency = path.startsWith("/app");
  const isActive = (i: NavItem) => (i.exact ? path === i.href : path === i.href || path.startsWith(i.href + "/"));

  const nav = (
    <div className="flex h-full flex-col">
      <div className="px-6 pb-6 pt-7">
        <Link href="/" className="inline-flex" aria-label="شناشيل">
          <img src="/brand/logo-horizontal-color.png" alt="شناشيل" className="h-10 w-auto" />
        </Link>
      </div>

      <div className="mx-4 mb-5 flex items-center gap-3 rounded-[16px] bg-paper px-3 py-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-gradient-to-br from-petrol to-emerald font-display text-caption font-bold text-white">
          {initials(workspace.name)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-caption font-semibold text-ink">{workspace.name}</p>
          <p className="text-micro text-slate">{workspace.tag}</p>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-4 pb-6">
        {groups.map((g, gi) => (
          <div key={gi}>
            {g.label && <p className="mb-1.5 px-4 text-micro font-medium text-slate/70">{g.label}</p>}
            <ul className="space-y-1">
              {g.items.map((i) => {
                const Icon = ICONS[i.icon];
                const active = isActive(i);
                return (
                  <li key={i.href}>
                    <Link
                      href={i.href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cx(
                        "group flex items-center gap-3 rounded-full px-4 py-2.5 text-body transition-all duration-150",
                        active
                          ? "bg-gradient-to-l from-petrol to-emerald font-semibold text-white shadow-[0_8px_20px_-8px_rgba(15,118,110,0.55)]"
                          : "text-ink/75 hover:bg-paper hover:text-ink",
                      )}
                    >
                      <Icon className={cx("size-[19px] shrink-0", active ? "text-white" : "text-slate group-hover:text-petrol")} strokeWidth={1.75} />
                      <span className="flex-1 truncate">{i.label}</span>
                      {!!i.badge && (
                        <span className={cx("num min-w-5 rounded-full px-1.5 py-px text-center text-micro font-semibold", active ? "bg-white text-petrol" : "bg-flag text-white")}>
                          {i.badge}
                        </span>
                      )}
                      {!active && !i.badge && <ChevronLeft className="size-4 shrink-0 text-slate/40 opacity-0 transition-opacity group-hover:opacity-100" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface lg:grid lg:grid-cols-[280px_1fr]">
      <aside className="sticky top-0 hidden h-screen bg-surface lg:block">{nav}</aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 start-0 w-[292px] bg-surface shadow-float">
            <button onClick={() => setOpen(false)} className="absolute end-3 top-7 rounded-full p-2 text-slate hover:bg-paper" aria-label="إغلاق">
              <X className="size-4" />
            </button>
            {nav}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-[76px] items-center gap-3 bg-surface/90 px-4 backdrop-blur-md sm:px-8">
          <button onClick={() => setOpen(true)} className="grid size-10 place-items-center rounded-full bg-paper text-ink lg:hidden" aria-label="القائمة">
            <Menu className="size-5" />
          </button>
          {inAgency ? (
            <GlobalSearch placeholder="ابحث عن عميل أو طلب أو بيع" />
          ) : (
            <form action={search.action} className="relative w-full max-w-md">
              {search.extra && Object.entries(search.extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
              <Search className="pointer-events-none absolute start-4 top-1/2 size-4 -translate-y-1/2 text-slate" />
              <input
                name="q"
                placeholder={search.placeholder}
                aria-label="بحث"
                className="h-11 w-full rounded-full border border-transparent bg-paper pe-4 ps-10 text-body text-ink outline-none transition-colors placeholder:text-slate/70 focus:border-petrol/30 focus:bg-surface focus:ring-4 focus:ring-petrol/10"
              />
            </form>
          )}
          <div className="ms-auto flex items-center gap-3">
            <span className="hidden text-caption text-slate xl:block">{date}</span>
            <div className="flex items-center gap-2 [&_button]:rounded-full">
              <InstallButton />
              {inAgency && <NotificationBell />}
            </div>
            <div className="flex items-center gap-2.5 rounded-full bg-paper py-1 pe-1 ps-4">
              <div className="hidden text-end leading-tight sm:block">
                <p className="text-caption font-semibold text-ink">{user.name}</p>
                <p className="text-micro text-slate">{user.role}</p>
              </div>
              <span className="grid size-9 place-items-center rounded-full bg-gradient-to-br from-petrol to-emerald font-display text-caption font-semibold text-white">
                {initials(user.name)}
              </span>
            </div>
            <form action={signOut}>
              <button className="grid size-10 place-items-center rounded-full bg-paper text-slate transition-colors hover:bg-flag/10 hover:text-flag" aria-label="تسجيل الخروج" title="تسجيل الخروج">
                <LogOut className="size-4" />
              </button>
            </form>
          </div>
        </header>

        {/* Pale canvas with the big rounded corner against the sidebar (reference design). */}
        <main className="min-w-0 flex-1 bg-paper px-4 py-7 sm:px-8 lg:rounded-ss-[40px] lg:py-9 2xl:px-12">
          <div className="animate-[rise_280ms_cubic-bezier(0.16,1,0.3,1)]">{children}</div>
        </main>
      </div>
    </div>
  );
}
