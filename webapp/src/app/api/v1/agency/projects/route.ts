import { prisma } from "@/lib/db";
import { ok, staffRoute } from "@/lib/mobile-agency";

// GET /api/v1/agency/projects — the agency's active projects (lead project picker; project is required on the web).
export const GET = staffRoute(async (_req, user) => {
  const rows = await prisma.project.findMany({
    where: { agencyId: user.agencyId, isActive: true },
    orderBy: { nameAr: "asc" },
    select: { id: true, nameAr: true, districtAr: true },
  });
  return ok(rows);
});
