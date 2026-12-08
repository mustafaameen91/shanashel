import { z } from "zod";
import { prisma } from "@/lib/db";
import { body, fail } from "@/lib/mobile";
import { ok, requestViewing, requireMobile, seekerViewingsWhere } from "@/lib/mobile-serializers";

/** GET /me/viewings: the seeker's viewings across agencies (matched by their Client phone). */
export async function GET(req: Request) {
  const user = await requireMobile(req);
  if (user instanceof Response) return user;
  const rows = await prisma.viewing.findMany({
    where: seekerViewingsWhere(user.phone),
    orderBy: { scheduledAt: "desc" },
    take: 100,
    select: {
      id: true, status: true, scheduledAt: true, note: true, agencyNote: true, createdAt: true,
      agency: { select: { nameAr: true } },
      listing: { select: { id: true, titleAr: true, referenceCode: true, districtAr: true } },
    },
  });
  return ok(
    rows.map((v) => ({
      id: v.id,
      status: v.status.toLowerCase(),
      requestedAtMillis: v.scheduledAt.getTime(),
      note: v.note,
      agencyNote: v.agencyNote,
      createdAtMillis: v.createdAt.getTime(),
      agencyNameAr: v.agency.nameAr,
      listing: v.listing,
    })),
  );
}

const schema = z.object({ listingId: z.string().max(40), requestedAt: z.string().datetime({ offset: true }), note: z.string().max(500).optional() });

/** POST /me/viewings { listingId, requestedAt, note? }: a REQUESTED viewing for the agency to confirm. */
export async function POST(req: Request) {
  const user = await requireMobile(req);
  if (user instanceof Response) return user;
  const parsed = schema.safeParse(await body(req));
  if (!parsed.success) return fail(400, "invalid_body");
  if (!user.phone) return fail(409, "phone_required");
  const when = new Date(parsed.data.requestedAt);
  if (when.getTime() < Date.now() - 60 * 60_000) return fail(400, "in_past");
  const v = await requestViewing(user, parsed.data.listingId, when, parsed.data.note?.trim() || null);
  if (!v) return fail(404, "listing_not_found");
  // 200 (not the old 201): the app's AuthedApi treats anything but 200 as failure.
  return ok({ id: v.id });
}
