// Seeker-app API shapes (same JSON the old Express API returned) + the enquiry/viewing
// routing shared by /api/public/v1 and /api/v1/me. Owner name/phone never leave this file:
// listingSelect does not select them (hard rule).
import type { EnquiryChannel, Prisma, User } from "@prisma/client";
import { prisma } from "./db";
import { normalizePhone } from "./format";
import { pickNextAgent, slaDeadline } from "./leads";
import { notify, notifyRoles } from "./notify";
import { ensureDefaultStages } from "./pipeline";
import { fail, json, mobileUser, type MobileUser } from "./mobile";

/** `{ data }` envelope the apps unwrap. */
export const ok = (data: unknown, status = 200) => json({ data }, status);

/** Origin the app reached us on (behind a proxy: X-Forwarded-*), for absolute image URLs. */
export function originOf(req: Request) {
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0];
  return host ? `${proto ?? new URL(req.url).protocol.replace(":", "")}://${host.split(",")[0]}` : new URL(req.url).origin;
}
export const abs = (origin: string, url: string | null | undefined) =>
  !url ? "" : /^https?:\/\//.test(url) ? url : `${origin}${url.startsWith("/") ? "" : "/"}${url}`;

/** Bearer user or a ready 401 response. */
export async function requireMobile(req: Request): Promise<MobileUser | Response> {
  return (await mobileUser(req)) ?? fail(401, "unauthorized");
}

export function toUser(u: Pick<User, "id" | "phone" | "name" | "role" | "agencyId">) {
  return { id: u.id, phone: u.phone, name: u.name || null, role: u.role, adminRole: null, agencyId: u.agencyId };
}

// ── Listings ───────────────────────────────────────────────────────────────

export const PUBLIC_LISTING = {
  reviewState: "APPROVED",
  status: { in: ["AVAILABLE", "RESERVED"] },
  agency: { is: { status: "ACCEPTED" } },
} satisfies Prisma.ListingWhereInput;

export const listingSelect = {
  id: true, referenceCode: true, titleAr: true, descriptionAr: true, propertyTypeAr: true, purpose: true,
  priceAmount: true, previousPrice: true, priceChangedAt: true, priceCurrency: true, bedrooms: true, bathrooms: true,
  areaSize: true, districtAr: true, cityAr: true, isVerified: true, isFeatured: true, photoCount: true, createdAt: true,
  imageUrl: true, status: true,
  agency: { select: { id: true, nameAr: true, logoUrl: true } },
  images: { select: { url: true }, orderBy: { sort: "asc" } },
  features: { select: { slug: true, labelAr: true, icon: true }, where: { isActive: true }, orderBy: { sortOrder: "asc" } },
} satisfies Prisma.ListingSelect;
type ListingRow = Prisma.ListingGetPayload<{ select: typeof listingSelect }>;

const daysSince = (d: Date) => Math.max(0, Math.floor((Date.now() - d.getTime()) / 86_400_000));
const PRICE_DROP_WINDOW_DAYS = 30; // a drop is badge-worthy only while fresh

export function toListing(r: ListingRow, origin: string) {
  const images = (r.images.length ? r.images.map((i) => i.url) : r.imageUrl ? [r.imageUrl] : []).map((u) => abs(origin, u));
  const dropped = r.previousPrice != null && r.priceChangedAt != null && r.previousPrice > r.priceAmount && daysSince(r.priceChangedAt) <= PRICE_DROP_WINDOW_DAYS;
  return {
    id: r.id,
    referenceCode: r.referenceCode,
    titleAr: r.titleAr,
    descriptionAr: r.descriptionAr,
    propertyTypeAr: r.propertyTypeAr,
    purpose: r.purpose === "SALE" ? "sale" : "rent",
    priceAmount: Number(r.priceAmount),
    priceDropped: dropped,
    previousPrice: dropped ? Number(r.previousPrice) : null,
    priceCurrency: r.priceCurrency,
    bedrooms: r.bedrooms,
    bathrooms: r.bathrooms,
    areaSize: r.areaSize,
    districtAr: r.districtAr,
    cityAr: r.cityAr,
    agencyNameAr: r.agency.nameAr,
    agency: { id: r.agency.id, nameAr: r.agency.nameAr, logoUrl: r.agency.logoUrl ? abs(origin, r.agency.logoUrl) : null },
    isVerified: r.isVerified,
    isFeatured: r.isFeatured,
    photoCount: Math.max(r.photoCount, images.length),
    postedDaysAgo: daysSince(r.createdAt),
    publishedAtMillis: r.createdAt.getTime(),
    priceChangedAtMillis: dropped ? r.priceChangedAt!.getTime() : null,
    imageUrl: images[0] ?? "",
    images,
    // Extras the old API lacked; ignored by older app builds.
    status: r.status.toLowerCase(),
    features: r.features,
  };
}

/** Rank a pool against a profile (types/districts/purpose/price), best first. Used by similar + recommended. */
export function rankListings(
  pool: ListingRow[],
  p: { types: string[]; districts: string[]; purpose?: string; price: number },
  limit: number,
) {
  const score = (r: ListingRow) => {
    let s = 0;
    if (p.types.includes(r.propertyTypeAr)) s += 3;
    if (p.districts.includes(r.districtAr)) s += 2;
    if (p.purpose && r.purpose === p.purpose) s += 1;
    const diff = p.price > 0 ? Math.abs(Number(r.priceAmount) - p.price) / p.price : 1;
    s += diff <= 0.25 ? 2 : diff <= 0.5 ? 1 : 0;
    return s;
  };
  return pool
    .map((r) => ({ r, s: score(r) }))
    .sort((a, b) => b.s - a.s || b.r.createdAt.getTime() - a.r.createdAt.getTime())
    .slice(0, limit)
    .map((x) => x.r);
}

// ── Enquiry → CRM lead ────────────────────────────────────────────────────

export const CHANNELS = ["call", "whatsapp", "message"] as const;
export const channelFromApi = (c: (typeof CHANNELS)[number]) => c.toUpperCase() as EnquiryChannel;
const CHANNEL_AR: Record<EnquiryChannel, string> = { CALL: "اتصال", WHATSAPP: "واتساب", MESSAGE: "رسالة" };

/** The seeker as a Client of the listing's agency (unique per agency + phone). */
async function clientFor(agencyId: string, phone: string, name: string | null | undefined) {
  name ||= (await prisma.user.findUnique({ where: { phone }, select: { name: true } }))?.name;
  return prisma.client.upsert({
    where: { agencyId_phone: { agencyId, phone } },
    update: {},
    create: { agencyId, phone, name: name || "عميل من تطبيق شناشيل", notes: "أُضيف تلقائياً من تطبيق شناشيل" },
    select: { id: true, name: true },
  });
}

/**
 * A marketplace contact becomes a lead for the listing's agency: entry stage of the
 * listing's track, round-robin agent, SLA from the agency default, agent notified.
 * The same client + listing within 24h reuses the open lead instead of duplicating it.
 * Returns null when the listing is not public.
 */
export async function routeEnquiry(listingId: string, channel: EnquiryChannel, rawPhone: string | null | undefined, name?: string | null) {
  const listing = await prisma.listing.findFirst({
    where: { id: listingId, ...PUBLIC_LISTING },
    select: { id: true, agencyId: true, purpose: true, titleAr: true, referenceCode: true, agency: { select: { phone: true, defaultSlaMin: true } } },
  });
  if (!listing) return null;
  const contact = { phone: listing.agency.phone, whatsapp: listing.agency.phone?.replace(/^\+/, "") ?? null };
  const phone = rawPhone ? normalizePhone(rawPhone) : null;
  // shortcut: an anonymous tap without a callback number can't become a lead (Client.phone is required).
  if (!phone) return { leadId: null, ...contact };

  const { agencyId } = listing;
  const track = listing.purpose; // SALE | RENT
  const client = await clientFor(agencyId, phone, name);
  const open = await prisma.lead.findFirst({
    where: { agencyId, clientId: client.id, listingId, closedAt: null, createdAt: { gt: new Date(Date.now() - 86_400_000) } },
    select: { id: true },
  });
  if (open) return { leadId: open.id, ...contact };

  const entryStage = () => prisma.leadStage.findFirst({ where: { agencyId, track }, orderBy: [{ isDefault: "desc" }, { sort: "asc" }], select: { id: true } });
  let stage = await entryStage();
  if (!stage) {
    await ensureDefaultStages(agencyId);
    stage = await entryStage();
  }
  if (!stage) throw new Error(`no lead stage for agency ${agencyId}`);

  const agentId = await pickNextAgent(agencyId, track);
  const now = new Date();
  const lead = await prisma.lead.create({
    data: {
      agencyId, clientId: client.id, listingId, stageId: stage.id, agentId, track, purpose: track,
      source: "LISTING", channel, interest: `${listing.titleAr} (${listing.referenceCode})`,
      assignedAt: agentId ? now : null, slaDueAt: slaDeadline(listing.agency.defaultSlaMin, now),
    },
    select: { id: true },
  });
  await prisma.activity.create({
    data: { agencyId, leadId: lead.id, clientId: client.id, type: "SYSTEM", body: `تواصل عبر تطبيق شناشيل (${CHANNEL_AR[channel]}) بخصوص ${listing.referenceCode}.` },
  });
  const n = { type: "LEAD_ASSIGNED" as const, title: `طلب جديد من التطبيق: ${client.name}`, body: listing.titleAr, link: `/app/leads/${lead.id}`, entityType: "lead" as const, entityId: lead.id };
  if (agentId) await notify(agencyId, [agentId], n);
  else await notifyRoles(agencyId, ["AGENCY_OWNER", "MANAGER"], { ...n, body: `${listing.titleAr}. لا يوجد وكيل متاح، يحتاج إلى إسناد.` });
  return { leadId: lead.id, ...contact };
}

/** Book a viewing as the seeker (Client found/created by phone in the listing's agency). */
export async function requestViewing(user: MobileUser, listingId: string, when: Date, note: string | null) {
  const listing = await prisma.listing.findFirst({ where: { id: listingId, ...PUBLIC_LISTING }, select: { id: true, agencyId: true, titleAr: true, referenceCode: true } });
  if (!listing) return null;
  const client = await clientFor(listing.agencyId, user.phone!, user.name);
  const v = await prisma.viewing.create({
    data: { agencyId: listing.agencyId, listingId, clientId: client.id, scheduledAt: when, status: "REQUESTED", note },
    select: { id: true },
  });
  await notifyRoles(listing.agencyId, ["AGENCY_OWNER", "MANAGER"], {
    type: "VIEWING_REQUESTED",
    title: `طلب معاينة: ${client.name}`,
    body: `${listing.titleAr} (${listing.referenceCode})`,
    link: "/app/viewings", entityType: "viewing", entityId: v.id,
  });
  return v;
}

/** Viewings that belong to this seeker: any agency's Client carrying their phone. */
export const seekerViewingsWhere = (phone: string | null) => ({ client: { phone: phone ?? "__none__" } }) satisfies Prisma.ViewingWhereInput;
