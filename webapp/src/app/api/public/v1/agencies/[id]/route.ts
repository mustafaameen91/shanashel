import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { abs, listingSelect, ok, originOf, PUBLIC_LISTING, toListing } from "@/lib/mobile-serializers";

/** GET /agencies/:id: public profile of an accepted agency + its public listings (newest first). */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = await prisma.agency.findFirst({
    where: { id, status: "ACCEPTED" },
    select: { id: true, nameAr: true, logoUrl: true, descriptionAr: true, addressAr: true, hoursAr: true, serviceAreasAr: true, licenseNumber: true },
  });
  if (!a) return fail(404, "agency_not_found");
  const origin = originOf(req);
  const rows = await prisma.listing.findMany({ where: { ...PUBLIC_LISTING, agencyId: id }, select: listingSelect, orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }], take: 100 });
  return ok({ ...a, logoUrl: a.logoUrl ? abs(origin, a.logoUrl) : null, listingsCount: rows.length, listings: rows.map((r) => toListing(r, origin)) });
}
