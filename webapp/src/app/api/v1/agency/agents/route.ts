import { prisma } from "@/lib/db";
import { CAN_WORK, canWorkTrack } from "@/lib/leads";
import { CRM } from "@/lib/session";
import { legacyRole, ok, staffRoute } from "@/lib/mobile-agency";
import type { Track } from "@prisma/client";

// GET /api/v1/agency/agents[?track=SALE|RENT] — active staff who can own leads (assignment picker).
export const GET = staffRoute(async (req, user) => {
  const t = new URL(req.url).searchParams.get("track")?.toUpperCase();
  const track = t === "SALE" || t === "RENT" ? (t as Track) : null;
  const rows = await prisma.user.findMany({
    where: { agencyId: user.agencyId, ...CAN_WORK, role: { in: CRM } },
    select: { id: true, name: true, role: true },
    orderBy: { createdAt: "asc" },
  });
  return ok(
    rows
      .filter((u) => !track || canWorkTrack(u.role, track))
      .map((u) => ({
        id: u.id,
        name: u.name,
        role: legacyRole(u.role),
        roleRaw: u.role,
        tracks: (["SALE", "RENT"] as Track[]).filter((x) => canWorkTrack(u.role, x)),
      })),
  );
});
