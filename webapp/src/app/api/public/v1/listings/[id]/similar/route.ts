import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { listingSelect, ok, originOf, PUBLIC_LISTING, rankListings, toListing } from "@/lib/mobile-serializers";

/** GET /listings/:id/similar: scored by type, district, purpose and price proximity. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const limit = Math.min(Math.max(Number(new URL(req.url).searchParams.get("limit")) || 6, 1), 12);
  const base = await prisma.listing.findFirst({
    where: { id, ...PUBLIC_LISTING },
    select: { id: true, propertyTypeAr: true, districtAr: true, purpose: true, priceAmount: true },
  });
  if (!base) return fail(404, "listing_not_found");
  const pool = await prisma.listing.findMany({
    where: { ...PUBLIC_LISTING, id: { not: base.id }, OR: [{ propertyTypeAr: base.propertyTypeAr }, { districtAr: base.districtAr }, { purpose: base.purpose }] },
    select: listingSelect,
    take: 40,
  });
  const origin = originOf(req);
  const ranked = rankListings(pool, { types: [base.propertyTypeAr], districts: [base.districtAr], purpose: base.purpose, price: Number(base.priceAmount) }, limit);
  return ok(ranked.map((r) => toListing(r, origin)));
}
