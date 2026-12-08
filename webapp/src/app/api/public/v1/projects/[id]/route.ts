import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { abs, ok, originOf } from "@/lib/mobile-serializers";
import { PROJECT_WHERE } from "../../developers/_shared";

/** GET /projects/:id: inventory = payment plans + buildings → units. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await prisma.project.findFirst({
    where: { id, ...PROJECT_WHERE, developer: { isActive: true } },
    select: {
      id: true, nameAr: true, districtAr: true, imageUrl: true, status: true,
      developer: { select: { id: true, name: true } },
      paymentPlans: { orderBy: { downPaymentPct: "asc" }, select: { id: true, nameAr: true, downPaymentPct: true, months: true, noteAr: true } },
      buildings: {
        orderBy: [{ sortOrder: "asc" }, { nameAr: "asc" }],
        select: {
          id: true, nameAr: true, floors: true,
          units: {
            orderBy: [{ sortOrder: "asc" }, { floor: "asc" }],
            select: { id: true, code: true, floor: true, propertyTypeAr: true, areaSize: true, bedrooms: true, bathrooms: true, priceIqd: true, priceCurrency: true, status: true, paymentPlanId: true },
          },
        },
      },
    },
  });
  if (!p) return fail(404, "project_not_found");
  return ok({
    id: p.id,
    nameAr: p.nameAr,
    districtAr: p.districtAr,
    imageUrl: abs(originOf(req), p.imageUrl),
    status: p.status === "READY" ? "ready" : "offPlan",
    developerId: p.developer.id,
    developerNameAr: p.developer.name,
    paymentPlans: p.paymentPlans,
    buildings: p.buildings.map((b) => ({
      ...b,
      units: b.units.map(({ priceIqd, ...u }) => ({ ...u, propertyTypeAr: u.propertyTypeAr ?? "", priceAmount: Number(priceIqd), status: u.status.toLowerCase() })),
    })),
  });
}
