// Lead import: parse CSV, validate + normalize rows, split duplicates, preview the even
// distribution. Pure (no server imports) so the browser preview and the server action
// run the exact same rules. Ported from Lintel web/src/components/crm/leadsImport.ts.
import type { LeadSource, Track } from "@prisma/client";
import { normalizePhone } from "@/lib/format";

export const MAX_ROWS = 5000;
export const TEMPLATE_HEADERS = ["الاسم", "الهاتف", "المسار", "المصدر", "الاهتمام", "مهلة الاستجابة", "المشروع"];

const HEADER_MAP: Record<string, keyof RawRow> = {
  "الاسم": "name", name: "name", "الاسم الكامل": "name", "اسم العميل": "name",
  "الهاتف": "phone", phone: "phone", "رقم الهاتف": "phone", "الجوال": "phone", "الموبايل": "phone", mobile: "phone",
  "المسار": "track", track: "track", "النوع": "track", type: "track",
  "المصدر": "source", source: "source",
  "الاهتمام": "interest", interest: "interest", "الملاحظات": "interest", notes: "interest",
  "مهلة الاستجابة": "slaMinutes", slaminutes: "slaMinutes", "المهلة": "slaMinutes", sla: "slaMinutes",
  "المشروع": "project", project: "project",
};

const TRACK_MAP: Record<string, Track> = {
  "بيع": "SALE", "مبيعات": "SALE", "شراء": "SALE", sale: "SALE",
  "إيجار": "RENT", "ايجار": "RENT", "تأجير": "RENT", "استئجار": "RENT", rent: "RENT",
};

const SOURCE_MAP: Record<string, LeadSource> = {
  "واتساب": "WHATSAPP", whatsapp: "WHATSAPP",
  "اتصال": "PHONE", "هاتف": "PHONE", phone: "PHONE",
  "إعلان": "META_ADS", "اعلان": "META_ADS", "ميتا": "META_ADS", "فيسبوك": "META_ADS", "انستغرام": "META_ADS", ad: "META_ADS", meta: "META_ADS",
  "شناشيل": "LISTING", listing: "LISTING",
  "زيارة": "WALK_IN", walk_in: "WALK_IN", walkin: "WALK_IN",
  "توصية": "REFERRAL", "إحالة": "REFERRAL", "احالة": "REFERRAL", referral: "REFERRAL",
  "معرض": "EXHIBITION", exhibition: "EXHIBITION",
  "أخرى": "OTHER", "اخرى": "OTHER", other: "OTHER",
};

type RawRow = { name: string; phone: string; track: string; source: string; interest: string; slaMinutes: string; project: string };

export type ValidRow = {
  name: string;
  /** Normalized +9647XXXXXXXXX */
  phone: string;
  track: Track;
  source: LeadSource;
  interest?: string;
  slaMinutes?: number;
  /** Project name; unknown or blank -> the import's default project. */
  project?: string;
};
export type InvalidCode = "name_short" | "phone_invalid" | "track_unknown" | "track_forbidden";
export type InvalidRow = { row: number; name: string; code: InvalidCode; value?: string };
export type DupReason = "file" | "lead" | "client";
export type DupRow = { row: ValidRow; reason: DupReason };

export const invalidLabel = (r: InvalidRow) =>
  ({
    name_short: "الاسم مفقود أو قصير",
    phone_invalid: `رقم هاتف غير صالح${r.value ? `: «${r.value}»` : ""}`,
    track_unknown: `مسار غير معروف: «${r.value || "فارغ"}». استخدم بيع أو إيجار`,
    track_forbidden: "لا تملك صلاحية هذا المسار",
  })[r.code];
export const dupLabel: Record<DupReason, string> = { file: "مكرر داخل الملف", lead: "لديه طلب سابق", client: "موجود كعميل" };

const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** Empty template with two example rows; UTF-8 BOM so Excel opens Arabic correctly. */
export function templateCsv(): string {
  const rows = [
    TEMPLATE_HEADERS,
    ["محمد علي", "07701234567", "بيع", "واتساب", "يبحث عن شقة في المنصور", "30", ""],
    ["نور أحمد", "07709998877", "إيجار", "إعلان", "شقة للإيجار في الكرادة", "30", ""],
  ];
  return "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
}

/** Arabic-Indic / Persian digits -> Latin, so "٠٧٧٠..." validates. */
const latinDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

/** RFC 4180 CSV (quotes, escaped quotes, newlines in quotes). Delimiter auto-detected from the header: , ; ؛ or tab. */
export function parseCsv(text: string): Record<string, string>[] {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.slice(0, src.search(/\r?\n|$/));
  const delim = [",", ";", "؛", "\t"].reduce((best, d) => (firstLine.split(d).length > firstLine.split(best).length ? d : best), ",");
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === delim) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  const [header, ...body] = rows.filter((r) => r.some((v) => v.trim() !== ""));
  if (!header) return [];
  const keys = header.map((h) => h.trim());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? "").trim()])));
}

/** True when the header row has at least name + phone columns we recognise. */
export function hasRequiredColumns(rows: Record<string, string>[]) {
  const fields = new Set(Object.keys(rows[0] ?? {}).map((k) => HEADER_MAP[k] ?? HEADER_MAP[k.toLowerCase()]));
  return fields.has("name") && fields.has("phone");
}

export function validateRows(rawRows: Record<string, string>[], canTrack: (t: Track) => boolean) {
  const valid: ValidRow[] = [];
  const invalid: InvalidRow[] = [];
  rawRows.forEach((raw, idx) => {
    const row = idx + 2; // header is row 1
    const o: Partial<RawRow> = {};
    for (const k of Object.keys(raw)) {
      const field = HEADER_MAP[k.trim()] ?? HEADER_MAP[k.trim().toLowerCase()];
      if (field) o[field] = String(raw[k] ?? "").trim();
    }
    const name = o.name ?? "";
    const phoneRaw = o.phone ?? "";
    const trackRaw = o.track ?? "";
    if (name.length < 2) return void invalid.push({ row, name, code: "name_short" });
    const phone = normalizePhone(latinDigits(phoneRaw));
    if (!phone) return void invalid.push({ row, name, code: "phone_invalid", value: phoneRaw });
    const track = TRACK_MAP[trackRaw] ?? TRACK_MAP[trackRaw.toLowerCase()];
    if (!track) return void invalid.push({ row, name, code: "track_unknown", value: trackRaw });
    if (!canTrack(track)) return void invalid.push({ row, name, code: "track_forbidden" });
    const source: LeadSource = o.source ? (SOURCE_MAP[o.source] ?? SOURCE_MAP[o.source.toLowerCase()] ?? "OTHER") : "IMPORT";
    const n = parseInt(latinDigits(o.slaMinutes ?? ""), 10);
    valid.push({
      name: name.slice(0, 120),
      phone,
      track,
      source,
      interest: o.interest?.slice(0, 2000) || undefined,
      slaMinutes: Number.isNaN(n) || n < 0 ? undefined : Math.min(n, 100000),
      project: o.project || undefined,
    });
  });
  return { valid, invalid };
}

export function tracksIn(rows: ValidRow[]): Track[] {
  const s = new Set(rows.map((r) => r.track));
  return (["SALE", "RENT"] as Track[]).filter((t) => s.has(t));
}

/** Even rotation per track across the chosen people (same order the server uses). */
export function distribute(rows: ValidRow[], people: { id: string; tracks: Track[] }[]) {
  const counts: Record<string, number> = {};
  const unassigned = { SALE: 0, RENT: 0 };
  const pools = { SALE: people.filter((p) => p.tracks.includes("SALE")), RENT: people.filter((p) => p.tracks.includes("RENT")) };
  const cursor = { SALE: 0, RENT: 0 };
  for (const r of rows) {
    const pool = pools[r.track];
    if (!pool.length) { unassigned[r.track]++; continue; }
    const p = pool[cursor[r.track]++ % pool.length];
    counts[p.id] = (counts[p.id] ?? 0) + 1;
  }
  return { counts, unassigned };
}

/** existing: normalized phone -> "lead" | "client". */
export function splitDuplicates(valid: ValidRow[], existing: Record<string, "lead" | "client">) {
  const unique: ValidRow[] = [];
  const dupes: DupRow[] = [];
  const seen = new Set<string>();
  for (const r of valid) {
    if (existing[r.phone]) dupes.push({ row: r, reason: existing[r.phone] });
    else if (seen.has(r.phone)) dupes.push({ row: r, reason: "file" });
    else { seen.add(r.phone); unique.push(r); }
  }
  return { unique, dupes };
}
