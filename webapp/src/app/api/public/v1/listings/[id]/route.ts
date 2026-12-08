import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { abs, listingSelect, ok, originOf, PUBLIC_LISTING, toListing } from "@/lib/mobile-serializers";

/**
 * GET /listings/:id: the listing plus a richer `agency` block (listing count, licence,
 * whether it can be called). The agency phone itself is only handed out by POST /contact,
 * so every call/WhatsApp tap is recorded as a lead (hard rule #6).
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const row = await prisma.listing.findFirst({ where: { id, ...PUBLIC_LISTING }, select: listingSelect });
  if (!row) return fail(404, "listing_not_found");
  const origin = originOf(req);
  const [agency, listingsCount] = await Promise.all([
    prisma.agency.findUnique({ where: { id: row.agency.id }, select: { licenseNumber: true, phone: true, logoUrl: true } }),
    prisma.listing.count({ where: { ...PUBLIC_LISTING, agencyId: row.agency.id } }),
  ]);
  const base = toListing(row, origin);
  return ok({
    ...base,
    agency: {
      ...base.agency,
      logoUrl: agency?.logoUrl ? abs(origin, agency.logoUrl) : null,
      licenseNumber: agency?.licenseNumber ?? null,
      listingsCount,
      canContact: !!agency?.phone,
    },
  });
}
