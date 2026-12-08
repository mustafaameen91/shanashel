import cron from "node-cron";
import { runSlaSweep } from "./sla";
import { runReminders } from "./reminders";
import { runStaleDeals } from "./stale";
import { runListingExpiry } from "./listingExpiry";

// Each job file is owned by its area; this file only schedules them.
const g = globalThis as unknown as { __shnJobs?: boolean };

function safe(name: string, fn: () => Promise<unknown>) {
  return async () => {
    try {
      await fn();
    } catch (e) {
      console.error(`[jobs] ${name} failed`, e);
    }
  };
}

export function startJobs() {
  if (g.__shnJobs) return; // dev hot reload guard
  g.__shnJobs = true;
  cron.schedule("* * * * *", safe("sla", runSlaSweep)); // auto-reassign leads past their response deadline
  cron.schedule("* * * * *", safe("reminders", runReminders)); // follow-up reminders: 1h before + at due time
  cron.schedule("17 * * * *", safe("stale", runStaleDeals)); // deals stuck 72h in a stage
  cron.schedule("5 3 * * *", safe("listing-expiry", runListingExpiry)); // listings not confirmed for 14 days -> EXPIRED
  console.log("[jobs] scheduled: sla, reminders, stale, listing-expiry");
}
