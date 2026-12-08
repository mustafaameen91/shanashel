import type { AlertFrequency, AlertTargetType, SavedAlert } from "@prisma/client";

export const TYPES = ["broker", "developer", "project"] as const;
export const FREQS = ["daily", "everyThreeDays", "weekly"] as const;
export const typeFromApi = (t: (typeof TYPES)[number]) => t.toUpperCase() as AlertTargetType;
export const freqFromApi: Record<(typeof FREQS)[number], AlertFrequency> = { daily: "DAILY", everyThreeDays: "EVERY_THREE_DAYS", weekly: "WEEKLY" };
const freqToApi: Record<AlertFrequency, string> = { DAILY: "daily", EVERY_THREE_DAYS: "everyThreeDays", WEEKLY: "weekly" };

export const toApi = (a: SavedAlert) => ({
  id: a.id, type: a.type.toLowerCase(), targetId: a.targetId, targetName: a.targetName, targetImage: a.targetImage, frequency: freqToApi[a.frequency],
});
