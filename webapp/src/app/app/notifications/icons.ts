// Notification type -> icon + Arabic label. Plain module: used by the bell (client) and the page (server).
import type { NotificationType } from "@prisma/client";
import {
  AlertTriangle, ArrowRightLeft, CalendarClock, CalendarCheck, FileCheck2, Hourglass, Info, ReceiptText, Repeat, UserCheck, UserPlus, type LucideIcon,
} from "lucide-react";

export const notifIcon: Record<NotificationType, LucideIcon> = {
  LEAD_ASSIGNED: UserPlus,
  LEAD_REASSIGNED: Repeat,
  MANAGER_ALERT: AlertTriangle,
  ACTIVITY_DUE: CalendarClock,
  DEAL_STALE: Hourglass,
  DRAFT_SALE: ReceiptText,
  DEAL_TRANSFER_REQUEST: ArrowRightLeft,
  DEAL_TRANSFERRED: UserCheck,
  VIEWING_REQUESTED: CalendarCheck,
  LISTING_REVIEWED: FileCheck2,
  SYSTEM: Info,
};

export const notifTypeLabel: Record<NotificationType, string> = {
  LEAD_ASSIGNED: "طلب جديد",
  LEAD_REASSIGNED: "إعادة إسناد",
  MANAGER_ALERT: "تنبيه للمدير",
  ACTIVITY_DUE: "متابعة مستحقة",
  DEAL_STALE: "صفقة متوقفة",
  DRAFT_SALE: "مسودة بيع",
  DEAL_TRANSFER_REQUEST: "طلب تحويل",
  DEAL_TRANSFERRED: "تحويل صفقة",
  VIEWING_REQUESTED: "طلب معاينة",
  LISTING_REVIEWED: "مراجعة إعلان",
  SYSTEM: "النظام",
};

/** Only follow in-app paths from a notification link (never an external URL). */
export const safeLink = (l: string | null | undefined) => (l && l.startsWith("/") && !l.startsWith("//") ? l : null);
