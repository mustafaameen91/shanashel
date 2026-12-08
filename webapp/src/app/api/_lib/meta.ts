// Meta (Facebook / Instagram) Lead Ads -> automatic lead ingestion. Ported from Lintel
// server/src/modules/meta.ts. The Graph credentials live in env, so one deployment talks
// to one Facebook page; META_COMPANY_SLUG names the agency that page's leads belong to.
// Every query takes agencyId explicitly (webhook has no session).
import { createHmac, timingSafeEqual } from "node:crypto";
import { Prisma, type Track } from "@prisma/client";
import { prisma } from "@/lib/db";
import { notify } from "@/lib/notify";
import { CAN_WORK, canWorkTrack, effectiveSla, pickNextAgent, slaDeadline } from "@/lib/leads";
import { normalizePhone } from "@/lib/format";

const env = () => ({
  secret: process.env.META_APP_SECRET,
  token: process.env.META_PAGE_ACCESS_TOKEN,
  verify: process.env.META_VERIFY_TOKEN,
  slug: process.env.META_COMPANY_SLUG,
  pageId: process.env.META_PAGE_ID || null,
  base: process.env.META_GRAPH_BASE || "https://graph.facebook.com",
  version: process.env.META_GRAPH_VERSION || "v21.0",
  track: (process.env.META_LEAD_TRACK === "RENT" ? "RENT" : "SALE") as Track,
});

export const metaActive = () => Boolean(env().secret && env().token);
export const metaTrack = () => env().track;

/** Integration status for the settings page. */
export function metaStatus(agencySlug: string) {
  const e = env();
  return {
    active: metaActive(),
    verifyTokenSet: Boolean(e.verify),
    slugSet: Boolean(e.slug),
    webhookAgency: Boolean(e.slug) && e.slug === agencySlug,
    usable: metaActive() && (!e.slug || e.slug === agencySlug),
    track: e.track,
  };
}

export class MetaError extends Error {}

// ---------------------------------------------------------------- Graph API

interface FieldDatum { name: string; values?: string[] }
export interface GraphLead { id: string; created_time?: string; form_id?: string; field_data?: FieldDatum[] }

function graphUrl(path: string, params: Record<string, string> = {}) {
  const e = env();
  const u = new URL(`${e.base.replace(/\/$/, "")}/${e.version}/${path.replace(/^\//, "")}`);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  return u.toString();
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  const body = (await res.json().catch(() => ({}))) as T & { error?: { message?: string } };
  if (!res.ok || body.error) throw new MetaError(`graph_error: ${body.error?.message ?? res.status}`);
  return body;
}

const graphGet = <T>(path: string, params: Record<string, string>) => fetchJson<T>(graphUrl(path, params));

let tokenCache: { token: string; pageId: string | null } | null = null;

/**
 * A page owned by a Business Manager needs a Page token derived from the configured
 * (System User) token. Resolve the page, ask for its token, cache it; fall back to the
 * configured token when derivation isn't possible.
 */
async function graphToken(): Promise<{ token: string; pageId: string | null }> {
  if (tokenCache) return tokenCache;
  const src = env().token!;
  let pageId = env().pageId;
  try {
    if (!pageId) pageId = (await graphGet<{ data?: { id: string }[] }>("me/accounts", { access_token: src })).data?.[0]?.id ?? null;
    if (pageId) {
      const p = await graphGet<{ access_token?: string }>(pageId, { fields: "access_token", access_token: src });
      if (p.access_token) return (tokenCache = { token: p.access_token, pageId });
    }
  } catch (err) {
    console.warn("[meta] page token derivation failed, using the configured token", err);
  }
  if (!pageId) {
    try {
      pageId = (await graphGet<{ id?: string }>("me", { fields: "id", access_token: src })).id ?? null; // a page token answers /me with the page
    } catch { /* leave null */ }
  }
  return (tokenCache = { token: src, pageId });
}

/** Follow paging.next until exhausted (guarded against loops). */
async function graphAll<T>(path: string, params: Record<string, string>): Promise<T[]> {
  const out: T[] = [];
  let url: string | null = graphUrl(path, { limit: "100", ...params });
  const seen = new Set<string>();
  for (let i = 0; url && i < 500; i++) {
    if (seen.has(url)) break;
    seen.add(url);
    const page: { data?: T[]; paging?: { next?: string } } = await fetchJson(url);
    out.push(...(page.data ?? []));
    url = page.paging?.next ?? null;
  }
  return out;
}

// ---------------------------------------------------------------- mapping

const NAME_KEYS = new Set(["full_name", "first_name", "last_name"]);
const isPhoneKey = (k: string) => k === "phone_number" || k.includes("phone");

export function mapFields(fd: FieldDatum[] = []) {
  const get = (k: string) => fd.find((f) => f.name === k)?.values?.[0]?.trim() || "";
  const name = get("full_name") || [get("first_name"), get("last_name")].filter(Boolean).join(" ");
  const phone = get("phone_number") || fd.find((f) => isPhoneKey(f.name))?.values?.[0]?.trim() || "";
  const extras = fd
    .filter((f) => !NAME_KEYS.has(f.name) && !isPhoneKey(f.name) && f.values?.length)
    .map((f) => `${f.name.replace(/_/g, " ")}: ${f.values!.join(", ")}`);
  return { name, phone, interest: extras.join("\n") || null };
}

// ---------------------------------------------------------------- ingestion

export async function metaAgencyId(): Promise<string | null> {
  const slug = env().slug;
  if (!slug) return null;
  return (await prisma.agency.findUnique({ where: { slug }, select: { id: true } }))?.id ?? null;
}

/** Make sure a form row exists for this agency; returns it (or null if another agency owns the id). */
async function ensureForm(agencyId: string, formId: string, name?: string | null) {
  const existing = await prisma.metaForm.findUnique({ where: { id: formId } });
  if (existing) {
    if (existing.agencyId !== agencyId) return null;
    if (name && existing.name !== name) return prisma.metaForm.update({ where: { id: formId }, data: { name } });
    return existing;
  }
  try {
    return await prisma.metaForm.create({ data: { id: formId, agencyId, name: name ?? null } });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return prisma.metaForm.findUnique({ where: { id: formId } });
    throw err;
  }
}

async function directAssignee(agencyId: string, userId: string | null | undefined, track: Track) {
  if (!userId) return null;
  const u = await prisma.user.findFirst({ where: { id: userId, agencyId, ...CAN_WORK }, select: { id: true, role: true } });
  return u && canWorkTrack(u.role, track) ? u.id : null;
}

export async function createLeadFromGraph(
  agencyId: string,
  g: GraphLead,
  opts: { slaMinutes?: number; notifyAssignee?: boolean } = {},
): Promise<"created" | "skipped"> {
  const track = metaTrack();
  const stage = await prisma.leadStage.findFirst({ where: { agencyId, track, isDefault: true }, select: { id: true } });
  if (!stage) throw new MetaError(`no default ${track} stage for agency ${agencyId}`);
  const { name, phone, interest } = mapFields(g.field_data);
  const form = g.form_id ? await ensureForm(agencyId, g.form_id) : null;

  let agentId = await directAssignee(agencyId, form?.assignedToId, track);
  const reason = agentId ? ("MANUAL" as const) : ("ROUND_ROBIN" as const);
  if (!agentId) agentId = await pickNextAgent(agencyId, track, null);

  let projectId = form?.projectId ?? null;
  if (projectId && !(await prisma.project.findFirst({ where: { id: projectId, agencyId }, select: { id: true } }))) projectId = null;
  if (!projectId) projectId = (await prisma.project.findFirst({ where: { agencyId, isMetaDefault: true }, select: { id: true } }))?.id ?? null;

  // Client.phone is unique per agency: normalise Iraqi numbers, keep anything else as given.
  const clientPhone = normalizePhone(phone) ?? (phone || `meta-${g.id}`);
  const clientName = name || phone || "عميل من ميتا";
  const created = g.created_time ? new Date(g.created_time) : new Date();
  const createdAt = Number.isNaN(created.getTime()) ? new Date() : created;
  const now = new Date();
  const agency = await prisma.agency.findUniqueOrThrow({ where: { id: agencyId }, select: { defaultSlaMin: true } });

  try {
    const lead = await prisma.$transaction(async (tx) => {
      const client =
        (await tx.client.findUnique({ where: { agencyId_phone: { agencyId, phone: clientPhone } } })) ??
        (await tx.client.create({ data: { agencyId, name: clientName, phone: clientPhone } }));
      const lead = await tx.lead.create({
        data: {
          agencyId,
          clientId: client.id,
          stageId: stage.id,
          track,
          purpose: track,
          source: "META_ADS",
          interest,
          projectId,
          slaMinutes: opts.slaMinutes ?? null,
          agentId,
          assignedAt: agentId ? now : null,
          slaDueAt: agentId ? slaDeadline(effectiveSla(opts.slaMinutes, agency.defaultSlaMin), now) : null,
          metaLeadId: g.id,
          metaFormId: g.form_id ?? null,
          createdAt,
        },
      });
      if (agentId) await tx.leadReassignment.create({ data: { agencyId, leadId: lead.id, fromUserId: null, toUserId: agentId, reason } });
      await tx.activity.create({
        data: { agencyId, leadId: lead.id, clientId: client.id, type: "SYSTEM", body: `وصل الطلب من إعلانات ميتا${form?.name ? ` (نموذج: ${form.name})` : ""}.` },
      });
      return { id: lead.id, name: client.name, interest };
    });
    if (agentId && opts.notifyAssignee) {
      await notify(agencyId, [agentId], {
        type: "LEAD_ASSIGNED",
        title: `طلب جديد من إعلانات ميتا: ${lead.name}`,
        body: lead.interest ?? undefined,
        link: `/app/leads/${lead.id}`,
        entityType: "lead",
        entityId: lead.id,
      });
    }
    return "created";
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return "skipped"; // metaLeadId already ingested
    throw err;
  }
}

/** Fetch one lead from the Graph API and create it (idempotent on metaLeadId). */
export async function ingestLead(agencyId: string, leadgenId: string, formId?: string) {
  if (await prisma.lead.findUnique({ where: { metaLeadId: leadgenId }, select: { id: true } })) return "skipped" as const;
  const { token } = await graphToken();
  const g = await graphGet<GraphLead>(leadgenId, { fields: "id,created_time,form_id,field_data", access_token: token });
  if (!g.form_id && formId) g.form_id = formId;
  return createLeadFromGraph(agencyId, g, { notifyAssignee: true });
}

export async function syncForms(agencyId: string) {
  const { token, pageId } = await graphToken();
  if (!pageId) throw new MetaError("meta_page_unknown");
  const forms = await graphAll<{ id: string; name?: string }>(`${pageId}/leadgen_forms`, { fields: "id,name", access_token: token });
  for (const f of forms) await ensureForm(agencyId, f.id, f.name ?? null);
  return { forms, token };
}

/** Pull every historical lead: SLA 0 (no timer) and no notifications, like Lintel. */
export async function backfill(agencyId: string) {
  const { forms, token } = await syncForms(agencyId);
  let leads = 0, created = 0, skipped = 0;
  for (const f of forms) {
    const items = await graphAll<GraphLead>(`${f.id}/leads`, { fields: "id,created_time,field_data", access_token: token });
    for (const g of items) {
      leads++;
      if ((await createLeadFromGraph(agencyId, { ...g, form_id: f.id }, { slaMinutes: 0, notifyAssignee: false })) === "created") created++;
      else skipped++;
    }
  }
  return { forms: forms.length, leads, created, skipped };
}

// ---------------------------------------------------------------- webhook

export function verifyToken(mode: string | null, token: string | null) {
  const v = env().verify;
  return Boolean(v) && mode === "subscribe" && token === v;
}

/** X-Hub-Signature-256 = "sha256=" + HMAC-SHA256(raw body, app secret). Constant-time compare. */
export function verifySignature(raw: string, header: string | null): boolean {
  const secret = env().secret;
  if (!secret || !header?.startsWith("sha256=")) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(raw, "utf8").digest("hex"));
  const got = Buffer.from(header.slice("sha256=".length));
  return got.length === expected.length && timingSafeEqual(got, expected);
}

export type WebhookBody = {
  object?: string;
  entry?: { changes?: { field?: string; value?: { leadgen_id?: string; form_id?: string } }[] }[];
};

/** Test hook / config change: forget the derived page token. */
export function resetGraphCache() {
  tokenCache = null;
}
