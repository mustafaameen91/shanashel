"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, CheckCheck, LoaderCircle } from "lucide-react";
import type { NotificationType } from "@prisma/client";
import { ago } from "@/lib/format";
import { notifIcon, safeLink } from "@/app/app/notifications/icons";
import { markAllNotificationsRead, markNotificationRead } from "@/app/app/notifications/actions";
import { btn, cx } from "../ui";

type Item = { id: string; type: NotificationType; title: string; body: string | null; link: string | null; isRead: boolean; createdAt: string };
type Badges = { unread: number; draftSales: number; overdueFollowups: number; overdueLeads: number };

/** Top-bar bell: unread count (polled every 60s and on navigation) + dropdown of the latest notifications. */
export function NotificationBell() {
  const path = usePathname();
  const router = useRouter();
  const [badges, setBadges] = useState<Badges | null>(null);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Item[] | null>(null);
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  const refresh = useCallback(
    () =>
      fetch("/api/notifications/badges", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((b: Badges | null) => b && setBadges(b))
        .catch(() => {}),
    [],
  );

  // Refresh on every navigation, then every 60s.
  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 60_000);
    return () => clearInterval(t);
  }, [refresh, path]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function toggle() {
    if (open) return setOpen(false);
    setOpen(true);
    setFailed(false);
    const r = await fetch("/api/notifications?take=20", { cache: "no-store" }).catch(() => null);
    if (r?.ok) setItems((await r.json()).items);
    else setFailed(true);
  }

  async function go(n: Item) {
    setOpen(false);
    if (!n.isRead) {
      setItems((xs) => xs?.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)) ?? null);
      setBadges((b) => b && { ...b, unread: Math.max(0, b.unread - 1) });
      void markNotificationRead(n.id).then(refresh);
    }
    const link = safeLink(n.link);
    if (link) router.push(link);
  }

  async function markAll() {
    await markAllNotificationsRead();
    setItems((xs) => xs?.map((x) => ({ ...x, isRead: true })) ?? null);
    void refresh();
  }

  const unread = badges?.unread ?? 0;
  const hints = [
    badges?.overdueLeads ? { href: "/app/leads", text: `${badges.overdueLeads} طلب تجاوز مهلة الرد` } : null,
    badges?.overdueFollowups ? { href: "/app/followups", text: `${badges.overdueFollowups} متابعة متأخرة` } : null,
    badges?.draftSales ? { href: "/app/sales?tab=drafts", text: `${badges.draftSales} مسودة بيع بانتظار الإكمال` } : null,
  ].filter((x): x is { href: string; text: string } => !!x);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={unread ? `الإشعارات، ${unread} غير مقروء` : "الإشعارات"}
        className="relative grid size-9 place-items-center rounded-full text-slate transition-colors hover:bg-ink/5 hover:text-ink"
      >
        <Bell className="size-[19px]" strokeWidth={1.75} />
        {unread > 0 && (
          <span className="num absolute -end-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-flag px-1 text-[11px] font-semibold leading-none text-white ring-2 ring-surface">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div role="dialog" aria-label="الإشعارات" className="absolute end-0 top-11 z-40 w-[min(380px,calc(100vw-2rem))] overflow-hidden rounded-m border border-line bg-surface shadow-float">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h3 className="font-display font-semibold text-ink">الإشعارات</h3>
            {unread > 0 && (
              <button type="button" onClick={markAll} className={btn("ghost", "sm")}>
                <CheckCheck className="size-4" /> تحديد الكل كمقروء
              </button>
            )}
          </div>
          {hints.length > 0 && (
            <div className="flex flex-wrap gap-1.5 border-b border-line bg-paper px-4 py-2.5">
              {hints.map((h) => (
                <Link key={h.href} href={h.href} onClick={() => setOpen(false)} className="num rounded-full bg-flag/10 px-2 py-0.5 text-caption text-flag hover:bg-flag/15">
                  {h.text}
                </Link>
              ))}
            </div>
          )}
          <div className="max-h-[420px] overflow-y-auto">
            {items === null && !failed && (
              <p className="flex items-center justify-center gap-2 py-10 text-caption text-slate"><LoaderCircle className="size-4 animate-spin" /> جارٍ التحميل…</p>
            )}
            {failed && <p className="py-10 text-center text-caption text-flag">تعذّر تحميل الإشعارات. أعد المحاولة.</p>}
            {items?.length === 0 && (
              <div className="flex flex-col items-center px-6 py-10 text-center">
                <span className="grid size-11 place-items-center rounded-full bg-petrol/8 text-petrol"><Bell className="size-5" strokeWidth={1.75} /></span>
                <p className="mt-3 font-display font-semibold text-ink">لا توجد إشعارات</p>
                <p className="mt-1 text-caption text-slate">ستظهر هنا الطلبات المُسندة إليك والمتابعات المستحقة.</p>
              </div>
            )}
            {items && items.length > 0 && (
              <ul className="divide-y divide-line/70">
                {items.map((n) => {
                  const Icon = notifIcon[n.type] ?? Bell;
                  return (
                    <li key={n.id}>
                      <button type="button" onClick={() => go(n)} className={cx("flex w-full items-start gap-3 px-4 py-3 text-start transition-colors hover:bg-ink/[0.03]", !n.isRead && "bg-petrol/[0.04]")}>
                        <span className={cx("mt-0.5 grid size-8 shrink-0 place-items-center rounded-full", n.type === "MANAGER_ALERT" ? "bg-flag/10 text-flag" : "bg-petrol/10 text-petrol")}>
                          <Icon className="size-4" strokeWidth={1.75} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={cx("block text-body leading-snug text-ink", !n.isRead && "font-semibold")}>{n.title}</span>
                          {n.body && <span className="mt-0.5 line-clamp-2 block text-caption text-slate">{n.body}</span>}
                          <span className="num mt-1 block text-micro text-slate">{ago(n.createdAt)}</span>
                        </span>
                        {!n.isRead && <span className="mt-2 size-2 shrink-0 rounded-full bg-petrol" aria-label="غير مقروء" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <Link href="/app/notifications" onClick={() => setOpen(false)} className="block border-t border-line px-4 py-2.5 text-center text-caption font-medium text-petrol hover:bg-petrol/5">
            عرض كل الإشعارات
          </Link>
        </div>
      )}
    </div>
  );
}
