import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { MANAGERS } from "@/lib/session";
import { ROLE_IN, ok, parseBody, staffRoute } from "@/lib/mobile-agency";

type P = { id: string };

/** Target must be in this agency, not the caller, and not the owner (web `manageable`). */
async function manageable(agencyId: string, actorId: string, id: string) {
  if (id === actorId) return "self" as const;
  return prisma.user.findFirst({ where: { id, agencyId, role: { not: "AGENCY_OWNER" } } });
}

const schema = z.object({ isActive: z.boolean().optional(), role: z.enum(Object.keys(ROLE_IN) as [keyof typeof ROLE_IN]).optional() });

// PATCH /api/v1/agency/team/:id — activate/deactivate or change role (managers).
export const PATCH = staffRoute<P>(async (req, user, { id }) => {
  const t = await manageable(user.agencyId, user.id, id);
  if (t === "self") return fail(409, "cannot_modify_self");
  if (!t) return fail(404, "member_not_found");
  const b = await parseBody(req, schema);
  await prisma.user.update({ where: { id: t.id }, data: { isActive: b.isActive, role: b.role ? ROLE_IN[b.role] : undefined } });
  return ok({ ok: true });
}, MANAGERS);

// DELETE /api/v1/agency/team/:id — unlink from the agency (becomes SEEKER); open leads go unassigned.
export const DELETE = staffRoute<P>(async (_req, user, { id }) => {
  const t = await manageable(user.agencyId, user.id, id);
  if (t === "self") return fail(409, "cannot_remove_self");
  if (!t) return fail(404, "member_not_found");
  await prisma.$transaction([
    prisma.lead.updateMany({ where: { agencyId: user.agencyId, agentId: t.id, closedAt: null, stage: { isWon: false, isLost: false } }, data: { agentId: null, slaDueAt: null } }),
    prisma.user.update({ where: { id: t.id }, data: { agencyId: null, role: "SEEKER", canLogin: true, isActive: true } }),
  ]);
  return ok({ ok: true });
}, MANAGERS);
