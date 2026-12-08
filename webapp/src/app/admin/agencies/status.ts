import type { AgencyStatus } from "@prisma/client";
import type { Tone } from "@/components/ui";

export const agencyTone: Record<AgencyStatus, Tone> = {
  DRAFT: "neutral",
  UNDER_REVIEW: "warn",
  NEEDS_COMPLETION: "neutral",
  ACCEPTED: "gain",
  REJECTED: "flag",
  SUSPENDED: "flag",
};
