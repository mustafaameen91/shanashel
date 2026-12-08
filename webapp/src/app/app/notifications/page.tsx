import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency } from "@/lib/session";
import { ago, fmtDateTime } from "@/lib/format";
import { Badge, Card, EmptyState, LinkButton, Num, PageHeader, Tabs, btn, cx } from "@/components/ui";
import { SubmitButton } from "@/components/client";
import { PushToggle } from "../settings/notifications/PushToggle";
import { markAllNotificationsRead, markNotificationRead, openNotification } from "./actions";
import { notifIcon, notifTypeLabel, safeLink } from "./icons";

const PER_PAGE = 30;

export default async function NotificationsPage({ searchParams }: PageProps<"/app/notifications">) {
  const user = await requireAgency();
  const sp = await searchParams;
  const tab = sp.tab === "unread" ? "unread" : "all";
  const page = Math.max(1, Number(sp.page) || 1);
  const where = { userId: user.id, ...(tab === "unread" ? { isRead: false } : {}) };
  const [items, total, unread] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: { createdAt: "desc" }, take: PER_PAGE, skip: (page - 1) * PER_PAGE }),
    prisma.notification.count({ where: { userId: user.id } }),
    prisma.notification.count({ where: { userId: user.id, isRead: false } }),
  ]);
  const count = tab === "unread" ? unread : total;
  const pages = Math.max(1, Math.ceil(count / PER_PAGE));
  const href = (p: number) => `/app/notifications?${new URLSearchParams({ ...(tab === "unread" ? { tab } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;

  return (
    <>
      <PageHeader
        title="الإشعارات"
        description="كل ما يخصّك: طلبات جديدة، متابعات مستحقة، تحويلات ومسودات بيع."
        actions={
          unread > 0 && (
            <form action={markAllNotificationsRead}>
              <SubmitButton variant="secondary"><CheckCheck className="size-4" /> تحديد الكل كمقروء</SubmitButton>
            </form>
          )
        }
      />
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
        <div>
          <Tabs
            active={tab}
            items={[
              { key: "all", label: "الكل", href: "/app/notifications", count: total },
              { key: "unread", label: "غير المقروءة", href: "/app/notifications?tab=unread", count: unread },
            ]}
          />
          {items.length ? (
            <Card bodyClassName="p-0">
              <ul className="divide-y divide-line">
                {items.map((n) => {
                  const Icon = notifIcon[n.type];
                  const link = safeLink(n.link);
                  return (
                    <li key={n.id} className={cx("flex items-start gap-4 px-5 py-4", !n.isRead && "bg-petrol/[0.04]")}>
                      <span className={cx("mt-0.5 grid size-9 shrink-0 place-items-center rounded-full", n.type === "MANAGER_ALERT" ? "bg-flag/10 text-flag" : "bg-petrol/10 text-petrol")}>
                        <Icon className="size-[18px]" strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className={cx("text-body text-ink", !n.isRead && "font-semibold")}>{n.title}</p>
                          {!n.isRead && <span className="size-2 rounded-full bg-petrol" aria-label="غير مقروء" />}
                        </div>
                        {n.body && <p className="mt-0.5 whitespace-pre-line text-caption text-slate">{n.body}</p>}
                        <p className="mt-1 flex items-center gap-2 text-micro text-slate">
                          <Badge>{notifTypeLabel[n.type]}</Badge>
                          <span title={fmtDateTime(n.createdAt)}><Num>{ago(n.createdAt)}</Num></span>
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {link && (
                          <form action={openNotification.bind(null, n.id)}>
                            <button className={btn("secondary", "sm")}>فتح</button>
                          </form>
                        )}
                        {!n.isRead && (
                          <form action={markNotificationRead.bind(null, n.id)}>
                            <button className={btn("ghost", "sm")} title="تحديد كمقروء" aria-label="تحديد كمقروء"><CheckCheck className="size-4" /></button>
                          </form>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ) : (
            <Card>
              <EmptyState
                icon={Bell}
                title={tab === "unread" ? "لا توجد إشعارات غير مقروءة" : "لا توجد إشعارات بعد"}
                description={tab === "unread" ? "قرأت كل شيء. الإشعارات الجديدة ستظهر هنا وفي الجرس أعلى الصفحة." : "ستصلك هنا الطلبات المُسندة إليك والمتابعات المستحقة وطلبات التحويل."}
                action={tab === "unread" ? <LinkButton href="/app/notifications" variant="secondary">عرض الكل</LinkButton> : undefined}
              />
            </Card>
          )}
          {pages > 1 && (
            <nav className="mt-4 flex items-center justify-between text-caption text-slate">
              <span>صفحة <Num>{page}</Num> من <Num>{pages}</Num></span>
              <div className="flex gap-2">
                {page > 1 && <Link href={href(page - 1)} className={btn("secondary", "sm")}>السابق</Link>}
                {page < pages && <Link href={href(page + 1)} className={btn("secondary", "sm")}>التالي</Link>}
              </div>
            </nav>
          )}
        </div>
        <Card title="إشعارات هذا الجهاز">
          <p className="mb-4 text-caption text-slate">فعّلها لتصلك الإشعارات فوراً حتى والتطبيق مغلق. الإعداد خاص بهذا الجهاز والمتصفح.</p>
          <PushToggle />
        </Card>
      </div>
    </>
  );
}
