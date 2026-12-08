import type { Prisma, ViewingStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ok, staffRoute, toViewing, viewingInclude, viewingScope } from "@/lib/mobile-agency";

const STATUSES = ["REQUESTED", "CONFIRMED", "COMPLETED", "NO_SHOW", "CANCELLED", "RESCHEDULED", "REJECTED"];

// GET /api/v1/agency/viewings[?status=requested][&scope=upcoming] — soonest first. Agents: own only.
export const GET = staffRoute(async (req, user) => {
  const q = new URL(req.url).searchParams;
  const where: Prisma.ViewingWhereInput = viewingScope(user);
  const status = q.get("status")?.toUpperCase();
  if (status && STATUSES.includes(status)) where.status = status as ViewingStatus;
  if (q.get("scope") === "upcoming") where.scheduledAt = { gte: new Date() };
  // shortcut: capped list, no paging (old app loads all).
  const rows = await prisma.viewing.findMany({ where, orderBy: { scheduledAt: "asc" }, include: viewingInclude, take: 500 });
  return ok(rows.map(toViewing));
});
