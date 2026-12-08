import { z } from "zod";
import { prisma } from "@/lib/db";
import { AGENCY_ROLES } from "@/lib/session";
import { fail } from "@/lib/mobile";
import { absUrl, ok, originOf, parseBody, staffRoute, storedUrl } from "@/lib/mobile-agency";

// GET /api/v1/agency/profile — the agency's own profile (old shape + plan/trial).
export const GET = staffRoute(async (req, user) => {
  const a = await prisma.agency.findUnique({ where: { id: user.agencyId } });
  if (!a) return fail(404, "agency_not_found");
  return ok({
    id: a.id,
    nameAr: a.nameAr,
    status: a.status.toLowerCase(),
    descriptionAr: a.descriptionAr,
    phone: a.phone,
    licenseNumber: a.licenseNumber,
    logoUrl: absUrl(originOf(req), a.logoUrl),
    addressAr: a.addressAr,
    hoursAr: a.hoursAr,
    serviceAreasAr: a.serviceAreasAr,
    websiteUrl: a.websiteUrl,
    plan: a.plan,
    trialEndsAtMillis: a.trialEndsAt?.getTime() ?? null,
    canEdit: user.role === "AGENCY_OWNER",
  });
}, AGENCY_ROLES);

const schema = z.object({
  nameAr: z.string().trim().min(2).max(120).optional(),
  descriptionAr: z.string().trim().max(1000).nullable().optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  logoUrl: z.string().nullable().optional(),
  addressAr: z.string().trim().max(400).nullable().optional(),
  hoursAr: z.string().trim().max(120).nullable().optional(),
  serviceAreasAr: z.string().trim().max(200).nullable().optional(),
  websiteUrl: z.string().trim().max(200).nullable().optional(),
});

// PATCH /api/v1/agency/profile — owner only (web rule: managers read-only).
export const PATCH = staffRoute(async (req, user) => {
  const b = await parseBody(req, schema);
  await prisma.agency.update({ where: { id: user.agencyId }, data: { ...b, logoUrl: b.logoUrl ? storedUrl(b.logoUrl, originOf(req)) : b.logoUrl } });
  return ok({ ok: true });
}, ["AGENCY_OWNER"]);
