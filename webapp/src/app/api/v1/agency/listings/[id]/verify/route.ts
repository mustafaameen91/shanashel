import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { ok, originOf, parseBody, staffRoute, storedUrl } from "@/lib/mobile-agency";

const schema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  capturedAt: z.string().datetime(),
  photoUrls: z.array(z.string().min(1)).min(1).max(20),
});

// POST /api/v1/agency/listings/:id/verify — on-site geo-tagged capture for admin review.
export const POST = staffRoute<{ id: string }>(async (req, user, { id }) => {
  const listing = await prisma.listing.findFirst({ where: { id, agencyId: user.agencyId }, select: { id: true } });
  if (!listing) return fail(404, "listing_not_found");
  const b = await parseBody(req, schema);
  const pending = await prisma.verification.count({ where: { listingId: listing.id, status: "PENDING" } });
  if (pending) return fail(409, "verification_pending", "يوجد توثيق بانتظار المراجعة لهذا الإعلان");
  const v = await prisma.verification.create({
    data: {
      listingId: listing.id,
      agentId: user.id,
      lat: b.lat,
      lng: b.lng,
      capturedAt: new Date(b.capturedAt),
      photoCount: b.photoUrls.length,
      photos: { create: b.photoUrls.map((u) => ({ url: storedUrl(u, originOf(req)) })) },
    },
  });
  return ok({ id: v.id, status: v.status, listingId: v.listingId }, 201);
});
