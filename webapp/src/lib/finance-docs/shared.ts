import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";
import { readStored } from "@/lib/files";
import { amountInWords, fontCss } from "@/lib/pdf";
import { currentUser, FINANCE } from "@/lib/session";

/**
 * Shared print layout for every finance PDF (ported from Lintel templates/shared.ts).
 * Each agency gets a letterhead from its own name, phone, address and logo.
 * Colours come from the generated token file, never hardcoded here.
 *
 * Usage in a route handler:
 *   const html = await docPage(await agencyLetterhead(user.agencyId), { title: "سند قبض", ref }, body);
 *   return pdfResponse(await renderPdf(html), "voucher.pdf");
 */

export type LetterheadAgency = { nameAr: string; phone: string | null; addressAr: string | null; logoUrl: string | null };
export type DocMeta = { title: string; ref?: string | null; date?: string | null };

export const esc = (s: unknown): string =>
  s == null ? "" : String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const n0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
/** Amounts come wrapped in an LTR-isolated span so signs and "د.ع" never reorder inside Arabic text. */
export const pIqd = (v: unknown, sign: "" | "+" | "−" = "") => (v == null || v === "" ? "-" : `<span class="num">${sign}${n0.format(Number(String(v)))} د.ع</span>`);
export const pUsd = (v: unknown) => (v == null || v === "" ? "-" : `<span class="num">$${Number(String(v)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>`);
export const pPct = (v: unknown) => (v == null || v === "" ? "-" : `${parseFloat(Number(String(v)).toFixed(4))}%`);
export const pDate = (v: Date | string | null | undefined) => (!v ? "-" : (typeof v === "string" ? v : v.toISOString()).slice(0, 10));
/** "فقط خمسة ملايين دينار عراقي لا غير" */
export const iqdWords = (v: number) => (Math.round(v) > 0 ? `فقط ${amountInWords(Math.round(v))} دينار عراقي لا غير` : "-");

/** Letterhead data for an agency (use with letterhead / docPage). */
export async function agencyLetterhead(agencyId: string): Promise<LetterheadAgency> {
  const a = await prisma.agency.findUniqueOrThrow({ where: { id: agencyId }, select: { nameAr: true, phone: true, addressAr: true, logoUrl: true } });
  return a;
}

/** Stored file (logo, receipt image) as a data: URI so Chrome needs no network/auth. */
export async function dataUri(url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  const buf = await readStored(url);
  if (!buf) return null;
  const ext = url.split(".").pop()?.toLowerCase();
  const mime = ext === "png" ? "image/png" : ext === "svg" ? "image/svg+xml" : ext === "jpg" || ext === "jpeg" ? "image/jpeg" : "image/webp";
  return `data:${mime};base64,${buf.toString("base64")}`;
}

let tokenCss: Promise<string> | undefined;
/** `:root{--color-*}` pulled from the generated tokens file. */
function tokenVars() {
  tokenCss ??= readFile(path.join(process.cwd(), "src/app/tokens.g.css"), "utf8")
    .then((css) => `:root{${(css.match(/--color-[\w]+:\s*[^;]+;/g) ?? []).join("")}}`)
    .catch(() => "");
  return tokenCss;
}

/** Base print CSS shared by all finance documents (sales + cash). Uses token vars. */
export const BASE_CSS = `
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body { font-family: "IBM Plex Sans Arabic", Tahoma, sans-serif; font-size: 10.5pt; line-height: 1.55; color: var(--color-ink);
    background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .num { font-variant-numeric: tabular-nums; direction: ltr; unicode-bidi: isolate; }
  .ltr { direction: ltr; unicode-bidi: isolate; }
  .muted { color: var(--color-slate); }
  .lh { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-bottom: 12px; border-bottom: 3px solid var(--color-petrol); }
  .lh-co { display: flex; align-items: center; gap: 12px; }
  .lh-co img { max-height: 56px; max-width: 160px; object-fit: contain; }
  .lh-mark { width: 46px; height: 46px; border-radius: 12px; background: var(--color-petrol); color: #fff; display: grid; place-items: center; font-family: "Readex Pro"; font-weight: 700; font-size: 20pt; }
  .lh-name { font-family: "Readex Pro"; font-size: 15pt; font-weight: 700; }
  .lh-contact { font-size: 8.5pt; color: var(--color-slate); }
  .lh-doc { text-align: end; }
  .lh-doc .title { font-family: "Readex Pro"; font-size: 15pt; font-weight: 700; color: var(--color-petrol); }
  .lh-doc .ref { font-size: 10pt; font-weight: 600; }
  h2 { font-size: 11pt; margin: 18px 0 8px; color: var(--color-petrolDeep); display: flex; align-items: center; gap: 8px; }
  h2::before { content: ""; width: 4px; height: 14px; border-radius: 2px; background: var(--color-petrol); }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .grid3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; }
  .box { border: 1px solid var(--color-line); border-radius: 10px; padding: 10px 12px; break-inside: avoid; }
  .box h3 { margin: 0 0 6px; font-size: 9.5pt; color: var(--color-slate); font-weight: 600; }
  .big { font-family: "Readex Pro"; font-size: 14pt; font-weight: 700; }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 3px 12px; margin: 0; }
  dt { color: var(--color-slate); font-size: 9pt; }
  dd { margin: 0; font-weight: 600; }
  table { width: 100%; border-collapse: collapse; break-inside: auto; }
  tr { break-inside: avoid; }
  th { background: var(--color-paper); color: var(--color-ink); font-weight: 600; font-size: 8.8pt; text-align: start; padding: 7px 8px; border-bottom: 1px solid var(--color-line); }
  td { padding: 7px 8px; border-bottom: 1px solid var(--color-line); vertical-align: top; }
  td.n, th.n { text-align: end; font-variant-numeric: tabular-nums; }
  tr.total td { font-weight: 700; background: var(--color-paper); border-top: 1.5px solid var(--color-slate); }
  .neg { color: var(--color-flag); }
  .pill { display: inline-block; padding: 1px 8px; border-radius: 999px; font-size: 8pt; font-weight: 600; border: 1px solid currentColor; }
  .ok { color: var(--color-gain); }
  .warn { color: var(--color-flag); }
  .info { color: var(--color-petrol); }
  .words { margin-top: 8px; padding: 8px 12px; border: 1px dashed var(--color-line); border-radius: 8px; background: var(--color-paper); font-weight: 600; }
  .foot { margin-top: 26px; padding-top: 8px; border-top: 1px solid var(--color-line); font-size: 8pt; color: var(--color-slate); display: flex; justify-content: space-between; }
  .sign { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 32px; margin-top: 44px; }
  .sign div { border-top: 1px solid var(--color-ink); padding-top: 6px; text-align: center; color: var(--color-slate); font-size: 9.5pt; }
  .thumbs { display: flex; flex-wrap: wrap; gap: 8px; }
  .thumbs figure { margin: 0; width: 120px; text-align: center; font-size: 8pt; color: var(--color-slate); }
  .thumbs img { width: 120px; height: 90px; object-fit: cover; border-radius: 6px; border: 1px solid var(--color-line); }
  .page-break { break-before: page; }
`;

/** Letterhead header HTML: logo (or initial mark), name, phone · address, and the document title/ref/date. */
export async function letterhead(agency: LetterheadAgency, doc: DocMeta): Promise<string> {
  const logo = await dataUri(agency.logoUrl);
  const contact = [agency.phone ? `<span class="ltr">${esc(agency.phone.replace(/^\+964/, "0"))}</span>` : "", esc(agency.addressAr)].filter(Boolean).join(" · ");
  return `<header class="lh">
  <div class="lh-co">
    ${logo ? `<img src="${logo}" alt="" />` : `<div class="lh-mark">${esc(agency.nameAr.trim().replace(/^ال/, "").charAt(0))}</div>`}
    <div><div class="lh-name">${esc(agency.nameAr)}</div>${contact ? `<div class="lh-contact">${contact}</div>` : ""}</div>
  </div>
  <div class="lh-doc">
    <div class="title">${esc(doc.title)}</div>
    ${doc.ref ? `<div class="ref ltr">${esc(doc.ref)}</div>` : ""}
    ${doc.date ? `<div class="muted num">${esc(doc.date)}</div>` : ""}
  </div>
</header>`;
}

/** Full RTL HTML document: fonts + tokens + BASE_CSS + letterhead + body + footer. Feed to renderPdf(). */
export async function docPage(agency: LetterheadAgency, doc: DocMeta, body: string, extraCss = ""): Promise<string> {
  const [fonts, vars, head] = await Promise.all([fontCss(), tokenVars(), letterhead(agency, doc)]);
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8" />
<style>${fonts}</style><style>${vars}${BASE_CSS}${extraCss}</style></head><body>
${head}
${body}
<div class="foot"><span>${esc(agency.nameAr)}</span><span class="num">${new Date().toISOString().slice(0, 16).replace("T", " ")}</span></div>
</body></html>`;
}

/**
 * Auth for finance PDF route handlers: the signed-in user if they hold a FINANCE role in an
 * active agency, else null (respond 403). Every query must still filter by user.agencyId.
 */
export async function financeUser() {
  const user = await currentUser();
  if (!user?.agencyId || !user.agency || user.agency.status === "SUSPENDED" || !FINANCE.includes(user.role)) return null;
  return user as typeof user & { agencyId: string };
}

export const forbidden = () => new Response("Forbidden", { status: 403 });
export const notFoundRes = () => new Response("Not found", { status: 404 });
