import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { listingInclude, ok, originOf, staffRoute, toAgencyListing } from "@/lib/mobile-agency";

// POST /api/v1/agency/listings/:id/confirm-available — "تأكيد التوفّر"; revives an EXPIRED listing.
export const POST = staffRoute<{ id: string }>(async (req, user, { id }) => {
  const l = await prisma.listing.findFirst({ where: { id, agencyId: user.agencyId }, select: { id: true, status: true } });
  if (!l) return fail(404, "listing_not_found");
  if (!["AVAILABLE", "RESERVED", "EXPIRED"].includes(l.status)) return fail(409, "not_confirmable", "لا يمكن تأكيد توفّر إعلان مباع أو مؤجر أو مسودة");
  const row = await prisma.listing.update({
    where: { id: l.id },
    data: { availabilityConfirmedAt: new Date(), ...(l.status === "EXPIRED" ? { status: "AVAILABLE" as const } : {}) },
    include: listingInclude,
  });
  return ok(toAgencyListing(row, originOf(req)));
});
