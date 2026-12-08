import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { listingSelect, ok, originOf, PUBLIC_LISTING, toListing } from "@/lib/mobile-serializers";

const str = (v: string | null) => (v && v.trim() ? v.trim() : undefined);
const int = (v: string | null) => {
  const n = Number(str(v));
  return str(v) !== undefined && Number.isFinite(n) ? Math.trunc(n) : undefined;
};

/** GET /listings: filtered, sorted public feed. Same query params as the old API, plus page/limit, featured, agency, ids. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const q = str(sp.get("q"));
  const purpose = str(sp.get("purpose"));
  const type = str(sp.get("type"));
  const districts = str(sp.get("districts"))?.split(",").map((d) => d.trim()).filter(Boolean);
  const minBeds = int(sp.get("minBeds"));
  const minBaths = int(sp.get("minBaths"));
  const priceMin = int(sp.get("priceMin"));
  const priceMax = int(sp.get("priceMax"));
  const limit = Math.min(Math.max(int(sp.get("limit")) ?? 50, 1), 100);
  const page = Math.max(int(sp.get("page")) ?? 1, 1);

  const where: Prisma.ListingWhereInput = { ...PUBLIC_LISTING };
  if (purpose === "sale") where.purpose = "SALE";
  if (purpose === "rent") where.purpose = "RENT";
  if (type) where.propertyTypeAr = type;
  if (districts?.length) where.districtAr = { in: districts };
  if (minBeds !== undefined) where.bedrooms = { gte: minBeds };
  if (minBaths !== undefined) where.bathrooms = { gte: minBaths };
  if (priceMin !== undefined || priceMax !== undefined) {
    where.priceAmount = { ...(priceMin !== undefined ? { gte: priceMin } : {}), ...(priceMax !== undefined ? { lte: priceMax } : {}) };
  }
  if (sp.get("verified") === "true") where.isVerified = true;
  if (sp.get("featured") === "true") where.isFeatured = true;
  const agency = str(sp.get("agency"));
  if (agency) where.agencyId = agency;
  // ids=a,b,c resolves saved / enquired listings in one round trip (off-market ones simply drop out).
  const ids = str(sp.get("ids"))?.split(",").map((d) => d.trim()).filter(Boolean).slice(0, 100);
  if (ids?.length) where.id = { in: ids };
  if (q) where.OR = [{ titleAr: { contains: q } }, { districtAr: { contains: q } }, { propertyTypeAr: { contains: q } }, { referenceCode: { contains: q } }];

  const orderBy: Prisma.ListingOrderByWithRelationInput[] =
    {
      newest: [{ createdAt: "desc" as const }],
      priceAsc: [{ priceAmount: "asc" as const }],
      priceDesc: [{ priceAmount: "desc" as const }],
    }[sp.get("sort") ?? ""] ?? [{ isFeatured: "desc" }, { createdAt: "desc" }]; // relevance: featured first, then freshest

  const rows = await prisma.listing.findMany({ where, orderBy, select: listingSelect, take: limit, skip: (page - 1) * limit });
  const origin = originOf(req);
  return ok(rows.map((r) => toListing(r, origin)));
}
