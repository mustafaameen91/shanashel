import "server-only";
import { prisma } from "@/lib/db";
import { num } from "@/lib/money";
import { RECIPIENT_ROLES } from "@/lib/sales";
import type { FormProject, FormMember } from "./SaleForm";

/** Everything the sale form needs, already converted to plain numbers for the client. */
export async function loadFormOptions(agencyId: string, keepUserIds: string[] = []) {
  const [clients, projects, team, fx] = await Promise.all([
    prisma.client.findMany({ where: { agencyId }, orderBy: { name: "asc" }, select: { id: true, name: true, phone: true } }),
    prisma.project.findMany({
      where: { agencyId },
      orderBy: { nameAr: "asc" },
      include: { developer: { select: { name: true } }, units: { orderBy: [{ sortOrder: "asc" }, { code: "asc" }] } },
    }),
    // Split recipients are person records: staff plus no-login partners / referrers / externals.
    // Inactive people already on this sale stay selectable so an edit does not drop them.
    prisma.user.findMany({
      where: { agencyId, role: { in: [...RECIPIENT_ROLES] }, OR: [{ isActive: true }, { id: { in: keepUserIds } }] },
      orderBy: [{ name: "asc" }],
      select: { id: true, name: true, role: true, employmentType: true },
    }),
    prisma.fxRate.findFirst({ where: { agencyId }, orderBy: { rateDate: "desc" } }),
  ]);
  // Unit prices are stored in the unit's own currency; the sale is in IQD.
  const rateNow = fx ? num(fx.iqdPerUsd) : 1310;
  const projectOpts: FormProject[] = projects.map((p) => ({
    id: p.id,
    name: p.nameAr,
    developer: p.developer.name,
    defaultCommissionPct: num(p.defaultCommissionPct),
    units: p.units.map((u) => ({ id: u.id, code: u.code, areaSize: u.areaSize, bedrooms: u.bedrooms, floor: u.floor, type: u.propertyTypeAr, priceIqd: u.priceCurrency === "USD" ? Math.round(num(u.priceIqd) * rateNow) : num(u.priceIqd), status: u.status })),
  }));
  const members: FormMember[] = team;
  return { clients, projects: projectOpts, team: members, fxRate: fx ? num(fx.iqdPerUsd) : 1310 };
}
