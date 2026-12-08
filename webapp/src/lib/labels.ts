// Arabic labels for enums, in one place.
import type {
  Role, AgencyStatus, ListingStatus, ReviewState, LeadSource, ViewingStatus,
  SplitRole, PayMethod, Purpose, TicketStatus, MoneyStatus, VerificationStatus, BaseMode,
} from "@prisma/client";

export const roleLabel: Record<Role, string> = {
  ADMIN: "مشرف المنصة", AGENCY_OWNER: "مالك الشركة", MANAGER: "مدير", ACCOUNTANT: "محاسب", AGENT: "وكيل مبيعات", RENTAL_AGENT: "وكيل إيجارات", PARTNER: "شريك", REFERRAL: "مُحيل", EXTERNAL: "جهة خارجية", SEEKER: "باحث",
};
export const agencyStatusLabel: Record<AgencyStatus, string> = {
  DRAFT: "طلب غير مُرسل", UNDER_REVIEW: "قيد المراجعة", NEEDS_COMPLETION: "تحتاج استكمال", ACCEPTED: "فعّالة", REJECTED: "مرفوضة", SUSPENDED: "موقوفة",
};
export const listingStatusLabel: Record<ListingStatus, string> = {
  DRAFT: "مسودة", AVAILABLE: "متاح", RESERVED: "محجوز", SOLD: "مُباع", RENTED: "مؤجَّر", EXPIRED: "منتهي (لم يُؤكَّد التوفّر)", ARCHIVED: "مؤرشف",
};
export const reviewStateLabel: Record<ReviewState, string> = {
  PENDING: "بانتظار المراجعة", APPROVED: "منشور", NEEDS_EDIT: "يحتاج تعديل", REJECTED: "مرفوض",
};
export const sourceLabel: Record<LeadSource, string> = {
  LISTING: "إعلان شناشيل", WALK_IN: "زيارة المكتب", PHONE: "اتصال", WHATSAPP: "واتساب", META_ADS: "إعلانات ميتا", REFERRAL: "إحالة", IMPORT: "استيراد", EXHIBITION: "معرض", OTHER: "أخرى",
};
export const viewingStatusLabel: Record<ViewingStatus, string> = {
  REQUESTED: "طلب جديد", CONFIRMED: "مؤكَّدة", COMPLETED: "تمّت", NO_SHOW: "لم يحضر", CANCELLED: "أُلغيت", RESCHEDULED: "أُعيدت جدولتها", REJECTED: "مرفوضة",
};
export const splitRoleLabel: Record<SplitRole, string> = {
  AGENT: "وكيل", MANAGER: "مدير", TEAM_LEADER: "قائد فريق", PARTNER: "شريك", REFERRAL: "مُحيل", EXTERNAL: "جهة خارجية", OWNER_CASHBACK: "كاش باك للمشتري",
};
export const baseModeLabel: Record<BaseMode, string> = { TOTAL: "من كامل الصافي", REMAINDER: "من المتبقي" };
export const payMethodLabel: Record<PayMethod, string> = {
  CASH: "نقداً", ZAINCASH: "زين كاش", FIB: "FIB", QI_CARD: "كي كارد", BANK: "تحويل مصرفي",
};
export const purposeLabel: Record<Purpose, string> = { SALE: "بيع", RENT: "إيجار" };
export const ticketStatusLabel: Record<TicketStatus, string> = { OPEN: "مفتوحة", IN_PROGRESS: "قيد المعالجة", RESOLVED: "محلولة", CLOSED: "مغلقة" };
export const moneyStatusLabel: Record<MoneyStatus, string> = { PENDING: "لم يُستلم", PARTIAL: "مستلم جزئياً", RECEIVED: "مستلم بالكامل" };
export const verificationStatusLabel: Record<VerificationStatus, string> = { PENDING: "بانتظار المراجعة", APPROVED: "موثَّق", REJECTED: "مرفوض" };

/** Stage colour keys -> Tailwind classes built only from tokens (no raw hex in screens). */
export const stageTone: Record<string, { dot: string; chip: string }> = {
  slate: { dot: "bg-slate", chip: "bg-slate/10 text-slate" },
  petrol: { dot: "bg-petrol", chip: "bg-petrol/10 text-petrol" },
  deep: { dot: "bg-petrolDeep", chip: "bg-petrolDeep/10 text-petrolDeep" },
  gain: { dot: "bg-gain", chip: "bg-gain/10 text-gain" },
  flag: { dot: "bg-flag", chip: "bg-flag/10 text-flag" },
  ink: { dot: "bg-ink", chip: "bg-ink/10 text-ink" },
};
export const stageToneKeys = Object.keys(stageTone);

export const trackLabel: Record<import("@prisma/client").Track, string> = { SALE: "بيع", RENT: "إيجار" };
export const channelLabel: Record<import("@prisma/client").EnquiryChannel, string> = { CALL: "اتصال", WHATSAPP: "واتساب", MESSAGE: "رسالة" };
export const employmentLabel: Record<import("@prisma/client").EmploymentType, string> = { EMPLOYEE: "موظف", FREELANCER: "مستقل" };
