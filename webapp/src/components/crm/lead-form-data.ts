import "server-only";
import { prisma } from "@/lib/db";
import { allowedTracks, isManager, type AgencyUser } from "@/lib/session";
import { canWorkTrack } from "@/lib/leads";
import { sourceLabel, trackLabel } from "@/lib/labels";
import type { LeadFormOptions } from "./LeadForm";

/** Everything <LeadForm>/<NewLeadDialog> needs, scoped to the signed-in user. Call from a server page. */
export async function loadLeadFormOptions(user: AgencyUser): Promise<LeadFormOptions> {
  const manager = isManager(user.role);
  const [projects, listings, team] = await Promise.all([
    prisma.project.findMany({ where: { agencyId: user.agencyId, isActive: true }, orderBy: { nameAr: "asc" }, select: { id: true, nameAr: true } }),
    prisma.listing.findMany({
      where: { agencyId: user.agencyId, status: { in: ["AVAILABLE", "RESERVED"] } },
      orderBy: { createdAt: "desc" },
      take: 300,
      select: { id: true, titleAr: true, referenceCode: true },
    }),
    manager
      ? prisma.user.findMany({
          where: { agencyId: user.agencyId, isActive: true, canLogin: true, role: { in: ["AGENCY_OWNER", "MANAGER", "AGENT", "RENTAL_AGENT"] } },
          orderBy: { name: "asc" },
          select: { id: true, name: true, role: true },
        })
      : [],
  ]);
  return {
    tracks: allowedTracks(user.role).map((t) => ({ value: t, label: trackLabel[t] })),
    sources: Object.entries(sourceLabel).map(([value, label]) => ({ value, label })),
    projects: projects.map((p) => ({ value: p.id, label: p.nameAr })),
    listings: listings.map((l) => ({ value: l.id, label: `${l.titleAr} · ${l.referenceCode}` })),
    team: manager
      ? team.filter((u) => u.id !== user.id).map((u) => ({ value: u.id, label: u.name, tracks: (["SALE", "RENT"] as const).filter((t) => canWorkTrack(u.role, t)) }))
      : null,
    me: user.name,
    defaultSla: user.agency.defaultSlaMin,
  };
}
