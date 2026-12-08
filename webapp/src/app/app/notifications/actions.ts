"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import { requireAgency } from "@/lib/session";
import { safeLink } from "./icons";

/** Own notifications only: the userId filter is the guard. */
export async function markNotificationRead(id: string) {
  const user = await requireAgency();
  await prisma.notification.updateMany({ where: { id: String(id), userId: user.id }, data: { isRead: true } });
  revalidatePath("/app/notifications");
}

export async function markAllNotificationsRead() {
  const user = await requireAgency();
  await prisma.notification.updateMany({ where: { userId: user.id, isRead: false }, data: { isRead: true } });
  revalidatePath("/app/notifications");
}

/** Mark read, then follow the deep link (in-app paths only). */
export async function openNotification(id: string) {
  const user = await requireAgency();
  const n = await prisma.notification.findFirst({ where: { id: String(id), userId: user.id }, select: { link: true } });
  if (!n) return;
  await prisma.notification.updateMany({ where: { id: String(id), userId: user.id }, data: { isRead: true } });
  const link = safeLink(n.link);
  revalidatePath("/app/notifications");
  if (link) redirect(link);
}
