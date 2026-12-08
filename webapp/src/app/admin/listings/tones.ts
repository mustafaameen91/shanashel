import type { ReviewState } from "@prisma/client";
import type { Tone } from "@/components/ui";

export const reviewTone: Record<ReviewState, Tone> = { PENDING: "warn", APPROVED: "gain", NEEDS_EDIT: "neutral", REJECTED: "flag" };
