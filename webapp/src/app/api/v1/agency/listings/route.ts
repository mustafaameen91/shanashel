import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { normalizePhone } from "@/lib/format";
import { listingInclude, listingSchema, needsConfirmWhere, nextReference, ok, originOf, parseBody, staffRoute, storedUrl, toAgencyListing } from "@/lib/mobile-agency";

// GET /api/v1/agency/listings[?needsVerification=1][&needsConfirmation=1][&includeArchived=1]
export const GET = staffRoute(async (req, user) => {
  const q = new URL(req.url).searchParams;
  const where: Prisma.ListingWhereInput = { agencyId: user.agencyId };
  if (q.get("includeArchived") !== "1") where.status = { not: "ARCHIVED" };
  if (q.get("needsVerification") === "1") {
    // Not verified yet and no on-site capture already waiting for review.
    where.isVerified = false;
    where.verifications = { none: { status: "PENDING" } };
  }
  if (q.get("needsConfirmation") === "1") where.AND = [needsConfirmWhere()];
  const rows = await prisma.listing.findMany({ where, orderBy: { createdAt: "desc" }, include: listingInclude });
  const origin = originOf(req);
  return ok(rows.map((l) => toAgencyListing(l, origin)));
});

// POST /api/v1/agency/listings — always enters Shnasheel review (reviewState PENDING).
export const POST = staffRoute(async (req, user) => {
  const b = await parseBody(req, listingSchema);
  let ownerPhone: string | null = null;
  if (b.ownerPhone) {
    ownerPhone = normalizePhone(b.ownerPhone);
    if (!ownerPhone) return fail(400, "invalid_owner_phone", "رقم هاتف المالك غير صحيح (مثال: 0770 123 4567)");
  }
  const images = (b.images ?? []).map((u) => storedUrl(u, originOf(req)));
  const row = await prisma.listing.create({
    data: {
      agencyId: user.agencyId,
      referenceCode: await nextReference(),
      titleAr: b.titleAr,
      descriptionAr: b.descriptionAr,
      propertyTypeAr: b.propertyTypeAr,
      purpose: b.purpose === "sale" ? "SALE" : "RENT",
      priceAmount: BigInt(Math.round(b.priceAmount)),
      priceCurrency: b.priceCurrency,
      bedrooms: b.bedrooms ?? 0,
      bathrooms: b.bathrooms ?? 0,
      areaSize: b.areaSize,
      districtAr: b.districtAr,
      cityAr: b.cityAr || "بغداد",
      address: b.address || null,
      status: b.status ? (b.status.toUpperCase() as "AVAILABLE") : "AVAILABLE",
      reviewState: "PENDING",
      availabilityConfirmedAt: new Date(),
      ownerName: b.ownerName || null,
      ownerPhone,
      imageUrl: images[0] ?? null,
      photoCount: images.length,
      images: { create: images.map((url, sort) => ({ url, sort })) },
    },
    include: listingInclude,
  });
  return ok(toAgencyListing(row, originOf(req)), 201);
});
