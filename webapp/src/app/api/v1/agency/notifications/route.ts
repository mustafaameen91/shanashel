import type { NotificationType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ok, staffRoute } from "@/lib/mobile-agency";

/** Old app icon buckets: lead | viewing | verified | rejected (anything else renders as chat). */
const bucket: Partial<Record<NotificationType, string>> = {
  LEAD_ASSIGNED: "lead", LEAD_REASSIGNED: "lead", MANAGER_ALERT: "alert", ACTIVITY_DUE: "followup", DEAL_STALE: "alert",
  DRAFT_SALE: "sale", DEAL_TRANSFER_REQUEST: "transfer", DEAL_TRANSFERRED: "transfer", VIEWING_REQUESTED: "viewing", LISTING_REVIEWED: "listing", SYSTEM: "system",
};

// GET /api/v1/agency/notifications[?take=30] — the user's own notifications, newest first.
export const GET = staffRoute(async (req, user) => {
  const take = Math.min(Math.max(Number(new URL(req.url).searchParams.get("take")) || 30, 1), 100);
  const rows = await prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take });
  return ok(
    rows.map((n) => ({
      id: n.id,
      type: n.type === "LISTING_REVIEWED" && /رُفض|تعديل/.test(n.title) ? "rejected" : n.type === "LISTING_REVIEWED" ? "verified" : (bucket[n.type] ?? "system"),
      rawType: n.type,
      title: n.title,
      body: n.body ?? "",
      link: n.link,
      entityType: n.entityType,
      entityId: n.entityId,
      isRead: n.isRead,
      createdAtMillis: n.createdAt.getTime(),
    })),
  );
});
