import { prisma } from "@/lib/db";
import { ok } from "@/lib/mobile-serializers";

/** GET /taxonomy: active property types, districts and features (admin-managed), ordered. */
export async function GET() {
  const where = { isActive: true };
  const orderBy = [{ sortOrder: "asc" as const }, { id: "asc" as const }];
  const [propertyTypes, districts, features] = await Promise.all([
    prisma.propertyType.findMany({ where, orderBy, select: { slug: true, labelAr: true, labelEn: true, icon: true } }),
    prisma.district.findMany({ where, orderBy, select: { slug: true, nameAr: true, nameEn: true, cityAr: true } }),
    prisma.feature.findMany({ where, orderBy, select: { slug: true, labelAr: true, labelEn: true, icon: true } }),
  ]);
  return ok({ propertyTypes, districts, features });
}
