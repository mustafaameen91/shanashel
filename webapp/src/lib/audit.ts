import "server-only";
import { prisma } from "./db";

/** One row per moderation action. action is a dotted key: agency.approve, listing.reject … */
export function logAudit(actorName: string, action: string, summary: string, targetType?: string, targetId?: string) {
  return prisma.auditLog.create({ data: { actorName, action, summary, targetType, targetId } });
}

/** Arabic labels for audit action keys (unknown keys fall back to the raw key). */
export const auditActionLabel: Record<string, string> = {
  "agency.accept": "قبول شركة",
  "agency.plan": "تغيير خطة الاشتراك",
  "agency.extend_trial": "تمديد الفترة التجريبية",
  "listing.feature": "تمييز إعلان",
  "listing.unfeature": "إلغاء تمييز إعلان",
  "cms.banner_create": "إضافة بانر",
  "cms.banner_update": "تعديل بانر",
  "cms.banner_toggle": "إظهار/إخفاء بانر",
  "cms.banner_delete": "حذف بانر",
  "cms.legal_update": "تحديث صفحة قانونية",
  "agency.request_completion": "طلب استكمال",
  "agency.reject": "رفض شركة",
  "agency.suspend": "إيقاف شركة",
  "agency.reactivate": "إعادة تفعيل شركة",
  "listing.approve": "نشر إعلان",
  "listing.needs_edit": "طلب تعديل إعلان",
  "listing.reject": "رفض إعلان",
  "verification.approve": "اعتماد توثيق",
  "verification.reject": "رفض توثيق",
  "user.activate": "تفعيل مستخدم",
  "user.deactivate": "تعطيل مستخدم",
  "ticket.update": "تحديث بلاغ",
  "taxonomy.create": "إضافة تصنيف",
  "taxonomy.rename": "تعديل تصنيف",
  "taxonomy.enable": "تفعيل تصنيف",
  "taxonomy.disable": "تعطيل تصنيف",
  "taxonomy.reorder": "إعادة ترتيب",
};
