import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { leadInclude, leadScope, ok, staffRoute, toLead } from "@/lib/mobile-agency";

// GET /api/v1/agency/leads[?stageId=][&track=SALE|RENT][&open=1] — newest first.
// Agents: own leads on their track only (pipelineScope rules).
export const GET = staffRoute(async (req, user) => {
  const q = new URL(req.url).searchParams;
  const where: Prisma.LeadWhereInput = { ...leadScope(user) };
  const stageId = q.get("stageId");
  if (stageId) where.stageId = stageId;
  const track = q.get("track")?.toUpperCase();
  if (track === "SALE" || track === "RENT") where.AND = [{ track }];
  if (q.get("open") === "1") where.closedAt = null;
  // shortcut: hard cap instead of paging; the old app loads the whole list. Add cursor paging past ~500 leads per user.
  const rows = await prisma.lead.findMany({ where, orderBy: { createdAt: "desc" }, include: leadInclude, take: 500 });
  return ok(rows.map(toLead));
});
