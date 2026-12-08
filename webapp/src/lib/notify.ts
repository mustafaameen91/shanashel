import { sendNotification, setVapidDetails } from "web-push";
import type { NotificationType, Role } from "@prisma/client";
import { prisma } from "./db";

/**
 * In-app notifications (+ web push when VAPID keys are set).
 * Every "you were assigned / a draft sale is waiting / transfer request" goes through here.
 */
export type NotifyInput = {
  type: NotificationType;
  title: string;
  body?: string;
  link?: string;
  entityType?: "lead" | "sale" | "transfer" | "viewing" | "listing" | "activity" | "agency";
  entityId?: string;
};

const pushEnabled = !!(process.env.VAPID_PUBLIC && process.env.VAPID_PRIVATE);
if (pushEnabled) {
  setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:admin@example.com", process.env.VAPID_PUBLIC!, process.env.VAPID_PRIVATE!);
}

export async function notify(agencyId: string | null, userIds: (string | null | undefined)[], n: NotifyInput) {
  const ids = [...new Set(userIds.filter((x): x is string => !!x))];
  if (!ids.length) return;
  await prisma.notification.createMany({
    data: ids.map((userId) => ({ agencyId, userId, type: n.type, title: n.title, body: n.body, link: n.link, entityType: n.entityType, entityId: n.entityId })),
  });
  if (pushEnabled) void push(ids, n);
}

/** Notify every active user of the agency with one of these roles. */
export async function notifyRoles(agencyId: string, roles: Role[], n: NotifyInput, exceptUserId?: string) {
  const users = await prisma.user.findMany({ where: { agencyId, role: { in: roles }, isActive: true, canLogin: true }, select: { id: true } });
  await notify(agencyId, users.map((u) => u.id).filter((id) => id !== exceptUserId), n);
}

/** Once the thing is handled (lead contacted, stage moved, follow-up done), clear its notifications. */
export async function clearEntityNotifications(entityType: string, entityId: string, userId?: string) {
  await prisma.notification.updateMany({ where: { entityType, entityId, isRead: false, ...(userId ? { userId } : {}) }, data: { isRead: true } });
}

async function push(userIds: string[], n: NotifyInput) {
  const subs = await prisma.pushSubscription.findMany({ where: { userId: { in: userIds } } });
  await Promise.all(
    subs.map((s) =>
      sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title: n.title, body: n.body, link: n.link }))
        .catch(async (e: { statusCode?: number }) => {
          // Gone/expired subscription: forget it.
          if (e.statusCode === 404 || e.statusCode === 410) await prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
        }),
    ),
  );
}
