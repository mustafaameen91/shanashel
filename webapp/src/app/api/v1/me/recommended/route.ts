import { prisma } from "@/lib/db";
import { listingSelect, ok, originOf, PUBLIC_LISTING, rankListings, requireMobile, toListing } from "@/lib/mobile-serializers";

/** GET /me/recommended: "picked for you" from the user's favourites; empty without favourites (app falls back). */
export async function GET(req: Request) {
  const user = await requireMobile(req);
  if (user instanceof Response) return user;
  const limit = Math.min(Math.max(Number(new URL(req.url).searchParams.get("limit")) || 10, 1), 20);
  const favIds = (await prisma.favourite.findMany({ where: { userId: user.id }, select: { listingId: true } })).map((f) => f.listingId);
  if (!favIds.length) return ok([]);
  const favs = await prisma.listing.findMany({ where: { id: { in: favIds } }, select: { propertyTypeAr: true, districtAr: true, priceAmount: true } });
  if (!favs.length) return ok([]);
  const types = [...new Set(favs.map((l) => l.propertyTypeAr))];
  const districts = [...new Set(favs.map((l) => l.districtAr))];
  const price = favs.reduce((s, l) => s + Number(l.priceAmount), 0) / favs.length;
  const pool = await prisma.listing.findMany({
    where: { ...PUBLIC_LISTING, id: { notIn: favIds }, OR: [{ propertyTypeAr: { in: types } }, { districtAr: { in: districts } }] },
    select: listingSelect,
    take: 50,
  });
  const origin = originOf(req);
  return ok(rankListings(pool, { types, districts, price }, limit).map((r) => toListing(r, origin)));
}
