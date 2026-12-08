import type { ListingStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { normalizePhone } from "@/lib/format";
import { SENSITIVE, listingInclude, listingPatchSchema, ok, originOf, parseBody, staffRoute, storedUrl, toAgencyListing } from "@/lib/mobile-agency";

type P = { id: string };

// PATCH /api/v1/agency/listings/:id — partial update. Same review rule as the web form:
// a change to title/description/price/currency/type/purpose/district/city/images, or saving a
// NEEDS_EDIT/REJECTED listing, sends it back to Shnasheel review (PENDING).
export const PATCH = staffRoute<P>(async (req, user, { id }) => {
  const cur = await prisma.listing.findFirst({ where: { id, agencyId: user.agencyId }, include: listingInclude });
  if (!cur) return fail(404, "listing_not_found");
  if (cur.status === "ARCHIVED") return fail(409, "listing_archived", "استعد الإعلان من الأرشيف أولاً");
  const b = await parseBody(req, listingPatchSchema);

  const next = {
    titleAr: b.titleAr,
    descriptionAr: b.descriptionAr,
    propertyTypeAr: b.propertyTypeAr,
    purpose: b.purpose ? (b.purpose === "sale" ? "SALE" : "RENT") : undefined,
    priceAmount: b.priceAmount != null ? BigInt(Math.round(b.priceAmount)) : undefined,
    priceCurrency: b.priceCurrency,
    districtAr: b.districtAr,
    cityAr: b.cityAr,
  } as const;
  const sensitive = SENSITIVE.some((k) => next[k] !== undefined && next[k] !== cur[k]);
  const images = b.images?.map((u) => storedUrl(u, originOf(req)));
  const imagesChanged = images != null && images.join("\n") !== cur.images.map((i) => i.url).join("\n");
  const resubmit = sensitive || imagesChanged || cur.reviewState === "NEEDS_EDIT" || cur.reviewState === "REJECTED";
  const priceChanged =
    (next.priceAmount !== undefined && next.priceAmount !== cur.priceAmount) || (next.priceCurrency !== undefined && next.priceCurrency !== cur.priceCurrency);
  const status = b.status ? (b.status.toUpperCase() as ListingStatus) : undefined;

  let ownerPhone: string | null | undefined = undefined;
  if (b.ownerPhone !== undefined) {
    ownerPhone = b.ownerPhone ? normalizePhone(b.ownerPhone) : null;
    if (b.ownerPhone && !ownerPhone) return fail(400, "invalid_owner_phone", "رقم هاتف المالك غير صحيح (مثال: 0770 123 4567)");
  }

  const data: Prisma.ListingUpdateInput = {
    ...next,
    bedrooms: b.bedrooms,
    bathrooms: b.bathrooms,
    areaSize: b.areaSize,
    address: b.address === undefined ? undefined : b.address || null,
    ownerName: b.ownerName === undefined ? undefined : b.ownerName || null,
    ownerPhone,
    status,
    ...(resubmit ? { reviewState: "PENDING", reviewNote: null } : {}),
    ...(priceChanged ? { previousPrice: cur.priceAmount, priceChangedAt: new Date() } : {}),
    // Putting an expired listing back on sale counts as confirming it is available.
    ...(cur.status === "EXPIRED" || (status === "AVAILABLE" && cur.status !== "AVAILABLE") ? { availabilityConfirmedAt: new Date() } : {}),
    ...(images != null
      ? { imageUrl: images[0] ?? null, photoCount: images.length, images: { deleteMany: {}, create: images.map((url, sort) => ({ url, sort })) } }
      : {}),
  };
  const row = await prisma.listing.update({ where: { id: cur.id }, data, include: listingInclude });
  return ok({ ...toAgencyListing(row, originOf(req)), resubmitted: resubmit });
});

// DELETE /api/v1/agency/listings/:id — archives (web rule: listings are archived, never hard-deleted).
export const DELETE = staffRoute<P>(async (_req, user, { id }) => {
  const { count } = await prisma.listing.updateMany({ where: { id, agencyId: user.agencyId }, data: { status: "ARCHIVED" } });
  if (!count) return fail(404, "listing_not_found");
  return ok({ ok: true, archived: true });
});
