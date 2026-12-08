import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { listingSelect, ok, originOf, PUBLIC_LISTING, toListing } from "@/lib/mobile-serializers";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const row = await prisma.listing.findFirst({ where: { id, ...PUBLIC_LISTING }, select: listingSelect });
  if (!row) return fail(404, "listing_not_found");
  return ok(toListing(row, originOf(req)));
}
