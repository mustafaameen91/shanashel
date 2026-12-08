import type { AgencyStatus } from "@prisma/client";
import { Info } from "lucide-react";

/** Listings of a non-accepted agency never reach the marketplace; say so wherever listings are managed. */
export function AgencyNotice({ status }: { status: AgencyStatus }) {
  if (status === "ACCEPTED") return null;
  const text =
    status === "REJECTED"
      ? "لم يُقبل طلب انضمام شركتك، لذلك لا تظهر إعلاناتك في سوق شناشيل."
      : status === "NEEDS_COMPLETION"
        ? "طلب فريق شناشيل استكمال بيانات الشركة. إعلاناتك لا تظهر في السوق حتى تُقبل الشركة."
        : "شركتك قيد المراجعة. يمكنك إضافة الإعلانات الآن، لكنها لا تظهر في سوق شناشيل حتى تُقبل الشركة.";
  return (
    <p role="status" className="mb-5 flex items-center gap-2 rounded-m border border-line bg-paper px-4 py-3 text-body text-ink">
      <Info className="size-4 shrink-0 text-petrol" />
      <span>{text} <a href="/apply" className="font-medium text-petrol hover:underline">متابعة الطلب</a></span>
    </p>
  );
}
