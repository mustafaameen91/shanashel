import type { ListingStatus, MandateType, ReviewState } from "@prisma/client";
import { reviewStateLabel } from "@/lib/labels";
import type { Tone } from "@/components/ui";
import { fmtIqd, fmtUsd } from "@/lib/money";

export function fmtPrice(amount: unknown, currency: "IQD" | "USD") {
  return currency === "USD" ? fmtUsd(amount) : fmtIqd(amount);
}

export const statusTone: Record<ListingStatus, Tone> = {
  DRAFT: "neutral", AVAILABLE: "petrol", RESERVED: "warn", SOLD: "ink", RENTED: "ink", EXPIRED: "flag", ARCHIVED: "neutral",
};
export const reviewTone: Record<ReviewState, Tone> = { PENDING: "neutral", APPROVED: "gain", NEEDS_EDIT: "flag", REJECTED: "flag" };
export const reviewText: Record<ReviewState, string> = { ...reviewStateLabel, PENDING: "بانتظار مراجعة شناشيل" };
export const mandateLabel: Record<MandateType, string> = { EXCLUSIVE: "حصري", OPEN: "مفتوح" };

/** Statuses an agency sets by hand (EXPIRED comes from the job, ARCHIVED from the archive button). */
export const MANUAL_STATUSES = ["DRAFT", "AVAILABLE", "RESERVED", "SOLD", "RENTED"] as const;

/** Availability must be re-confirmed every 14 days or the expiry job marks the listing EXPIRED. */
export const EXPIRE_DAYS = 14;
export const WARN_DAYS = 10; // "needs confirmation" badge shows from here, before the job expires it
export const ACTIVE_FOR_EXPIRY: ListingStatus[] = ["AVAILABLE", "RESERVED"];
export function confirmAge(l: { availabilityConfirmedAt: Date | null; createdAt: Date }) {
  return Math.floor((Date.now() - (l.availabilityConfirmedAt ?? l.createdAt).getTime()) / 86_400_000);
}
