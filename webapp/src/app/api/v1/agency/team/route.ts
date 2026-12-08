import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { normalizePhone } from "@/lib/format";
import { AGENCY_ROLES, MANAGERS } from "@/lib/session";
import { ROLE_IN, memberSelect, ok, parseBody, staffRoute, toMember } from "@/lib/mobile-agency";

// GET /api/v1/agency/team — login-capable staff of the agency (no-login commission recipients excluded).
export const GET = staffRoute(async (_req, user) => {
  const rows = await prisma.user.findMany({ where: { agencyId: user.agencyId, role: { in: AGENCY_ROLES } }, orderBy: { createdAt: "asc" }, select: memberSelect });
  return ok(rows.map(toMember));
});

const schema = z.object({
  phone: z.string().min(6),
  name: z.string().trim().min(2, "اكتب الاسم").max(80),
  role: z.enum(Object.keys(ROLE_IN) as [keyof typeof ROLE_IN]).default("agent"),
});

// POST /api/v1/agency/team — managers add a login staff member (web people rules).
export const POST = staffRoute(async (req, user) => {
  const b = await parseBody(req, schema);
  const phone = normalizePhone(b.phone);
  if (!phone) return fail(400, "invalid_phone", "رقم الهاتف غير صحيح. اكتبه بصيغة 07XX XXX XXXX");
  const role = ROLE_IN[b.role];
  const data = { name: b.name, role, phone, canLogin: true, isActive: true, agencyId: user.agencyId };
  const existing = await prisma.user.findUnique({ where: { phone } });
  if (existing) {
    if (existing.agencyId === user.agencyId) return fail(409, "already_member", `هذا الرقم مسجَّل مسبقاً لـ ${existing.name} في فريقك`);
    if (existing.agencyId || existing.role !== "SEEKER") return fail(409, "belongs_to_other_agency", "هذا الرقم يعود لحساب في شركة أخرى");
    // A marketplace seeker with this phone: attach the existing account to the agency.
    const u = await prisma.user.update({ where: { id: existing.id }, data, select: memberSelect });
    return ok(toMember(u), 201);
  }
  const u = await prisma.user.create({ data, select: memberSelect });
  return ok(toMember(u), 201);
}, MANAGERS);
