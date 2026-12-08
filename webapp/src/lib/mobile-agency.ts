// Agent-app REST API (/api/v1/agency/**): bearer auth guard, route wrapper and serializers.
// JSON shapes follow the old Express API (routes/agency.ts) so the Flutter models parse them;
// new fields are additive. Domain rules come from lib/leads, lib/pipeline and the web actions.
import { z } from "zod";
import type { Prisma, Role, Track } from "@prisma/client";
import { prisma } from "./db";
import { fail, json, mobileUser } from "./mobile";
import { AGENCY_ROLES, CRM, allowedTracks, isAgent, type AgencyUser } from "./session";
import { ACTIVE_FOR_EXPIRY, WARN_DAYS, confirmAge } from "@/app/app/listings/shared";

export type Staff = AgencyUser;

/** Bearer-token guard for agency staff (same rules as requireAgency, but JSON errors). */
export async function requireMobileStaff(req: Request, roles: Role[] = CRM): Promise<Staff | Response> {
  const user = await mobileUser(req);
  if (!user) return fail(401, "unauthorized");
  if (!user.agencyId || !user.agency || !AGENCY_ROLES.includes(user.role)) return fail(403, "not_agency_staff");
  if (user.agency.status === "SUSPENDED") return fail(403, "agency_suspended");
  if (user.agency.status === "DRAFT") return fail(403, "agency_draft");
  if (!roles.includes(user.role)) return fail(403, "forbidden");
  return user as Staff;
}

/** Route wrapper: auth + params + uniform errors (zod -> 400 invalid_body, else 500). */
export function staffRoute<P extends Record<string, string> = Record<string, never>>(
  fn: (req: Request, user: Staff, params: P) => Promise<Response>,
  roles: Role[] = CRM,
) {
  return async (req: Request, ctx: { params: Promise<P> }) => {
    try {
      const user = await requireMobileStaff(req, roles);
      if (user instanceof Response) return user;
      return await fn(req, user, ((await ctx?.params) ?? {}) as P);
    } catch (e) {
      if (e instanceof z.ZodError) return fail(400, "invalid_body", e.issues[0]?.message);
      console.error("[api/v1/agency]", e);
      return fail(500, "server_error");
    }
  };
}

export const ok = (data: unknown, status = 200) => json({ data }, status);

/** Parse a JSON body with zod (throws ZodError -> 400 via staffRoute). */
export async function parseBody<T extends z.ZodTypeAny>(req: Request, schema: T): Promise<z.infer<T>> {
  let raw: unknown = {};
  try {
    raw = await req.json();
  } catch {
    /* empty body */
  }
  return schema.parse(raw ?? {});
}

// ── URLs ──────────────────────────────────────────────────────────────────

export function originOf(req: Request) {
  const u = new URL(req.url);
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0].trim() || u.protocol.replace(":", "");
  const host = req.headers.get("x-forwarded-host")?.split(",")[0].trim() || req.headers.get("host") || u.host;
  return `${proto}://${host}`;
}
/** Stored "/media/..." -> absolute; external URLs untouched. */
export const absUrl = (origin: string, u: string | null | undefined) => (u ? (u.startsWith("/") ? origin + u : u) : null);
/** Our absolute URL (this origin, or any host's /media|/files upload) -> the stored relative path, so the DB never depends on a host. */
export const storedUrl = (u: string, origin: string) =>
  u.startsWith(origin + "/") ? u.slice(origin.length) : (u.match(/^https?:\/\/[^/]+(\/(?:media|files)\/.+)$/)?.[1] ?? u);

// ── Small mappers ─────────────────────────────────────────────────────────

const ms = (d: Date | null | undefined) => d?.getTime() ?? null;

/** Stage colours are palette keys on the web; the app works in #RRGGBB. */
const PALETTE: Record<string, string> = {
  slate: "#5B6B68", petrol: "#0F766E", deep: "#115E59", gain: "#16A34A", flag: "#DC2626", ink: "#0F1F1C",
};
export const colorHex = (key: string) => PALETTE[key] ?? (/^#[0-9a-fA-F]{6}$/.test(key) ? key : PALETTE.slate);
/** Nearest palette key for an app-picked hex (or a key passed through). */
export function colorKey(input: string | null | undefined): string {
  if (!input) return "slate";
  if (PALETTE[input]) return input;
  const m = input.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return "slate";
  const [r, g, b] = m.slice(1).map((h) => parseInt(h, 16));
  let best = "slate", dist = Infinity;
  for (const [k, hex] of Object.entries(PALETTE)) {
    const [r2, g2, b2] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const d = (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2;
    if (d < dist) [best, dist] = [k, d];
  }
  return best;
}

/** Old app roles: agency_owner | agency_agent. The real role is in roleRaw. */
export const legacyRole = (r: Role) => (r === "AGENCY_OWNER" ? "agency_owner" : r === "SEEKER" ? "seeker" : "agency_agent");

/** Tracks the user may work; `wanted` narrows to one when allowed. */
export function trackFor(user: Staff, wanted?: string | null): Track | null {
  const tracks = allowedTracks(user.role);
  if (!wanted) return tracks.includes("SALE") ? "SALE" : tracks[0];
  const t = wanted.toUpperCase();
  return (tracks as string[]).includes(t) ? (t as Track) : null;
}

/** Agents only see/act on their own leads, on their own track. */
export const leadScope = (user: Staff): Prisma.LeadWhereInput => ({
  agencyId: user.agencyId,
  track: { in: allowedTracks(user.role) },
  ...(isAgent(user.role) ? { agentId: user.id } : {}),
});
export const viewingScope = (user: Staff): Prisma.ViewingWhereInput => ({
  agencyId: user.agencyId,
  ...(isAgent(user.role) ? { agentId: user.id } : {}),
});

// ── Listings ──────────────────────────────────────────────────────────────

export const listingInclude = { images: { select: { url: true }, orderBy: { sort: "asc" } } } satisfies Prisma.ListingInclude;
type ListingRow = Prisma.ListingGetPayload<{ include: typeof listingInclude }>;

export const needsConfirm = (l: { status: ListingRow["status"]; availabilityConfirmedAt: Date | null; createdAt: Date }) =>
  ACTIVE_FOR_EXPIRY.includes(l.status) && confirmAge(l) >= WARN_DAYS;
/** Prisma filter matching needsConfirm. */
export const needsConfirmWhere = (): Prisma.ListingWhereInput => {
  const cutoff = new Date(Date.now() - WARN_DAYS * 86_400_000);
  return {
    status: { in: ACTIVE_FOR_EXPIRY },
    OR: [{ availabilityConfirmedAt: { lt: cutoff } }, { availabilityConfirmedAt: null, createdAt: { lt: cutoff } }],
  };
};

export function toAgencyListing(l: ListingRow, origin: string) {
  const imgs = l.images.length ? l.images.map((i) => i.url) : l.imageUrl ? [l.imageUrl] : [];
  return {
    id: l.id,
    referenceCode: l.referenceCode,
    titleAr: l.titleAr,
    descriptionAr: l.descriptionAr,
    propertyTypeAr: l.propertyTypeAr,
    purpose: l.purpose === "SALE" ? "sale" : "rent",
    priceAmount: Number(l.priceAmount),
    previousPrice: l.previousPrice == null ? null : Number(l.previousPrice),
    priceCurrency: l.priceCurrency,
    bedrooms: l.bedrooms,
    bathrooms: l.bathrooms,
    areaSize: l.areaSize,
    districtAr: l.districtAr,
    cityAr: l.cityAr,
    address: l.address,
    isVerified: l.isVerified,
    isFeatured: l.isFeatured,
    status: l.status.toLowerCase(),
    reviewState: l.reviewState.toLowerCase(),
    reviewNote: l.reviewNote,
    availabilityConfirmedAtMillis: ms(l.availabilityConfirmedAt),
    needsAvailabilityConfirm: needsConfirm(l),
    photoCount: l.photoCount,
    viewsCount: l.viewsCount,
    postedAt: l.createdAt.toISOString(),
    ownerName: l.ownerName,
    ownerPhone: l.ownerPhone,
    images: imgs.map((u) => absUrl(origin, u)!),
  };
}

// ── Leads ─────────────────────────────────────────────────────────────────

export const leadInclude = {
  client: { select: { id: true, name: true, phone: true } },
  listing: { select: { id: true, titleAr: true, referenceCode: true, districtAr: true } },
  project: { select: { id: true, nameAr: true, districtAr: true } },
  agent: { select: { id: true, name: true } },
  stage: { select: { id: true, name: true, color: true, sort: true, isDefault: true, isWon: true, isLost: true } },
  _count: { select: { activities: true } },
} satisfies Prisma.LeadInclude;
export type LeadRow = Prisma.LeadGetPayload<{ include: typeof leadInclude }>;

const channelOf = (l: LeadRow) =>
  l.channel ? l.channel.toLowerCase() : l.source === "WHATSAPP" ? "whatsapp" : l.source === "PHONE" || l.source === "WALK_IN" ? "call" : "message";

export const stageRef = (s: LeadRow["stage"]) => ({
  id: s.id, name: s.name, color: colorHex(s.color), colorKey: s.color, sort: s.sort, isDefault: s.isDefault, isWon: s.isWon, isLost: s.isLost,
});

export function toLead(l: LeadRow) {
  return {
    id: l.id,
    channel: channelOf(l),
    source: l.source,
    track: l.track,
    seekerPhone: l.client.phone, // old field: the buyer's phone now lives on the client
    client: l.client,
    stageId: l.stageId,
    stage: stageRef(l.stage),
    createdAtMillis: l.createdAt.getTime(),
    updatedAtMillis: l.updatedAt.getTime(),
    respondedAtMillis: ms(l.respondedAt),
    responseTimeSeconds: l.responseTimeSeconds,
    slaDueAtMillis: ms(l.slaDueAt),
    assignedAgentId: l.agentId,
    assignedAgentName: l.agent?.name ?? null,
    nextActionAtMillis: ms(l.nextActionAt),
    nextActionNote: l.nextActionNote,
    notesCount: l._count.activities,
    interest: l.interest,
    budgetIqd: l.budgetIqd == null ? null : Number(l.budgetIqd),
    valueIqd: l.valueIqd == null ? null : Number(l.valueIqd),
    stars: l.stars,
    expectedClose: l.expectedClose?.toISOString().slice(0, 10) ?? null,
    lostReason: l.lostReason,
    closedAtMillis: ms(l.closedAt),
    reassignmentCount: l.reassignmentCount,
    project: l.project,
    // The app requires a listing object; project/interest leads get a stand-in label.
    listing: l.listing ?? {
      id: null,
      titleAr: l.project?.nameAr ?? l.interest ?? "طلب بدون إعلان",
      referenceCode: "",
      districtAr: l.project?.districtAr ?? "",
    },
  };
}

export const activityInclude = { author: { select: { name: true } } } satisfies Prisma.ActivityInclude;
type ActivityRow = Prisma.ActivityGetPayload<{ include: typeof activityInclude }>;
/** Activity in the old "note" shape plus its CRM fields. */
export const toNote = (a: ActivityRow) => ({
  id: a.id,
  type: a.type,
  body: a.body,
  authorName: a.author?.name ?? null,
  authorId: a.authorId,
  leadId: a.leadId,
  clientId: a.clientId,
  dueAtMillis: ms(a.dueAt),
  isDone: a.isDone,
  doneAtMillis: ms(a.doneAt),
  createdAtMillis: a.createdAt.getTime(),
});

/** The lead if the caller may see it (tenancy + track + own-only), with the app include. */
export const findLead = (user: Staff, id: string) => prisma.lead.findFirst({ where: { id, ...leadScope(user) }, include: leadInclude });

// ── Viewings ──────────────────────────────────────────────────────────────

export const viewingInclude = {
  listing: { select: { id: true, titleAr: true, referenceCode: true, districtAr: true } },
  client: { select: { id: true, name: true, phone: true } },
  agent: { select: { id: true, name: true } },
} satisfies Prisma.ViewingInclude;
type ViewingRow = Prisma.ViewingGetPayload<{ include: typeof viewingInclude }>;

export const toViewing = (v: ViewingRow) => ({
  id: v.id,
  status: v.status.toLowerCase(),
  requestedAtMillis: v.scheduledAt.getTime(),
  note: v.note,
  agencyNote: v.agencyNote,
  outcome: v.outcome,
  seekerPhone: v.client.phone,
  client: v.client,
  assignedAgentId: v.agentId,
  assignedAgentName: v.agent?.name ?? null,
  createdAtMillis: v.createdAt.getTime(),
  listing: v.listing,
});

// ── Team ──────────────────────────────────────────────────────────────────

export const memberSelect = { id: true, name: true, phone: true, role: true, isActive: true, canLogin: true, lastLoginAt: true } as const;
export const toMember = (u: { id: string; name: string; phone: string | null; role: Role; isActive: boolean; canLogin: boolean; lastLoginAt: Date | null }) => ({
  id: u.id,
  name: u.name,
  phone: u.phone,
  role: legacyRole(u.role),
  roleRaw: u.role,
  tracks: allowedTracks(u.role),
  isActive: u.isActive,
  canLogin: u.canLogin,
  lastLoginAtMillis: ms(u.lastLoginAt),
});

// ── Listing writes (mirror app/app/listings/actions.ts rules) ─────────────

export const MANUAL_STATUS = ["draft", "available", "reserved", "sold", "rented"] as const;
/** Old app body; limits match the web form. No defaults here: PATCH uses .partial() and zod would apply them. */
export const listingPatchSchema = z.object({
  titleAr: z.string().trim().min(5, "العنوان قصير جداً").max(120, "العنوان طويل جداً"),
  descriptionAr: z.string().trim().min(20, "اكتب وصفاً لا يقل عن ٢٠ حرفاً").max(5000, "الوصف طويل جداً"),
  propertyTypeAr: z.string().trim().min(1, "اختر نوع العقار"),
  purpose: z.enum(["sale", "rent"]),
  priceAmount: z.number().positive("أدخل السعر"),
  priceCurrency: z.enum(["IQD", "USD"]),
  bedrooms: z.number().int().min(0).max(50),
  bathrooms: z.number().int().min(0).max(50),
  areaSize: z.number().int().min(10, "أدخل المساحة بالمتر المربع").max(1_000_000),
  districtAr: z.string().trim().min(1, "اختر المنطقة"),
  cityAr: z.string().trim().min(2).max(60),
  address: z.string().trim().max(300).nullable(),
  images: z.array(z.string().min(1)).max(20, "الحد الأقصى 20 صورة للإعلان"),
  ownerName: z.string().trim().max(80).nullable(),
  ownerPhone: z.string().trim().max(30).nullable(),
  status: z.enum(MANUAL_STATUS),
  // isFeatured is set by the platform admin only (web rule); accepted and ignored for old clients.
  isFeatured: z.boolean(),
  referenceCode: z.string(),
}).partial();
export const listingSchema = listingPatchSchema.required({
  titleAr: true, descriptionAr: true, propertyTypeAr: true, purpose: true, priceAmount: true, priceCurrency: true, areaSize: true, districtAr: true,
});
export type ListingBody = z.infer<typeof listingSchema>;

/** Next SHN-#### code (same scheme as the web createListing). */
export async function nextReference() {
  // shortcut: scans all codes like the web action; move to a counter table beyond a few thousand listings.
  const rows = await prisma.listing.findMany({ select: { referenceCode: true } });
  const max = rows.reduce((m, r) => Math.max(m, Number(r.referenceCode.replace(/\D/g, "")) || 0), 2399);
  return `SHN-${max + 1}`;
}

/** Fields whose change sends a listing back to Shnasheel review (images handled separately). */
export const SENSITIVE = ["titleAr", "descriptionAr", "priceAmount", "priceCurrency", "propertyTypeAr", "purpose", "districtAr", "cityAr"] as const;

/** App role names -> Role for team writes. Legacy "agency_agent" = sales agent. AGENCY_OWNER is never granted here. */
export const ROLE_IN = { agency_agent: "AGENT", agent: "AGENT", rental_agent: "RENTAL_AGENT", manager: "MANAGER", accountant: "ACCOUNTANT" } as const;

// ── Transfers (mirror app/app/transfers/actions.ts) ───────────────────────

export const transferNote = z.object({ note: z.string().trim().max(1000, "الملاحظة طويلة").optional().transform((v) => v || null) });

/** A PENDING transfer of this agency with what the decision needs. */
export const loadPendingTransfer = (agencyId: string, transferId: string) =>
  prisma.dealTransfer.findFirst({
    where: { id: transferId, agencyId, status: "PENDING" },
    include: {
      lead: { select: { id: true, track: true, clientId: true, agentId: true, closedAt: true, client: { select: { name: true } } } },
      fromUser: { select: { name: true } },
      toUser: { select: { name: true } },
    },
  });

/** Once decided, the managers' "transfer request" notifications are done. */
export const markTransferRequestRead = (transferId: string) =>
  prisma.notification.updateMany({ where: { entityType: "transfer", entityId: transferId, type: "DEAL_TRANSFER_REQUEST", isRead: false }, data: { isRead: true } });
