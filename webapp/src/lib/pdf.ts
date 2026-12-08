import { readFile } from "node:fs/promises";
import path from "node:path";
import puppeteer, { type Browser } from "puppeteer";

/**
 * HTML -> PDF with headless Chrome (same approach as Lintel). Arabic fonts are embedded
 * as base64 so documents render identically on any server.
 * Set PUPPETEER_EXECUTABLE_PATH on a server that has its own Chrome.
 */
const g = globalThis as unknown as { __shnBrowser?: Promise<Browser>; __shnFontCss?: Promise<string> };

function browser() {
  g.__shnBrowser ??= puppeteer.launch({
    headless: true,
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--font-render-hinting=none"],
  });
  return g.__shnBrowser;
}

const FONTS = [
  ["IBM Plex Sans Arabic", 400, "@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-400-normal.woff2"],
  ["IBM Plex Sans Arabic", 600, "@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-600-normal.woff2"],
  ["IBM Plex Sans Arabic", 700, "@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-700-normal.woff2"],
  ["Readex Pro", 700, "@fontsource/readex-pro/files/readex-pro-arabic-700-normal.woff2"],
  // Latin subsets so digits/refs in headings don't fall back to a serif font.
  ["IBM Plex Sans Arabic", 400, "@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-latin-400-normal.woff2"],
  ["IBM Plex Sans Arabic", 600, "@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-latin-600-normal.woff2"],
  ["IBM Plex Sans Arabic", 700, "@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-latin-700-normal.woff2"],
  ["Readex Pro", 700, "@fontsource/readex-pro/files/readex-pro-latin-700-normal.woff2"],
] as const;

/** @font-face rules with the fonts inlined. Put inside <style> of every document. */
export function fontCss() {
  g.__shnFontCss ??= Promise.all(
    FONTS.map(async ([family, weight, file]) => {
      const b64 = (await readFile(path.join(process.cwd(), "node_modules", file))).toString("base64");
      return `@font-face{font-family:"${family}";font-weight:${weight};src:url(data:font/woff2;base64,${b64}) format("woff2");}`;
    }),
  ).then((r) => r.join("\n"));
  return g.__shnFontCss;
}

/** Render a full HTML document (dir="rtl") to an A4 PDF buffer. */
export async function renderPdf(html: string, opts: { landscape?: boolean } = {}): Promise<Buffer> {
  const page = await (await browser()).newPage();
  try {
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluateHandle("document.fonts.ready");
    const pdf = await page.pdf({
      format: "A4",
      landscape: opts.landscape,
      printBackground: true,
      margin: { top: "14mm", bottom: "14mm", left: "12mm", right: "12mm" },
    });
    return Buffer.from(pdf);
  } finally {
    await page.close();
  }
}

/** Response helper for route handlers. */
export function pdfResponse(buf: Buffer, filename: string, inline = true) {
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "private, no-store",
    },
  });
}

/** Arabic words for an integer amount of dinars, for vouchers ("فقط ... دينار عراقي لا غير"). */
export function amountInWords(n: number): string {
  n = Math.floor(Math.abs(n));
  if (n === 0) return "صفر";
  const ones = ["", "واحد", "اثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة", "عشرة", "أحد عشر", "اثنا عشر", "ثلاثة عشر", "أربعة عشر", "خمسة عشر", "ستة عشر", "سبعة عشر", "ثمانية عشر", "تسعة عشر"];
  const tens = ["", "", "عشرون", "ثلاثون", "أربعون", "خمسون", "ستون", "سبعون", "ثمانون", "تسعون"];
  const hundreds = ["", "مائة", "مائتان", "ثلاثمائة", "أربعمائة", "خمسمائة", "ستمائة", "سبعمائة", "ثمانمائة", "تسعمائة"];
  const below1000 = (x: number) => {
    const parts: string[] = [];
    if (x >= 100) parts.push(hundreds[Math.floor(x / 100)]);
    const r = x % 100;
    if (r > 0 && r < 20) parts.push(ones[r]);
    else if (r >= 20) parts.push(r % 10 ? `${ones[r % 10]} و${tens[Math.floor(r / 10)]}` : tens[Math.floor(r / 10)]);
    return parts.join(" و");
  };
  const scales: [number, string, string, string][] = [
    [1e9, "مليار", "ملياران", "مليارات"],
    [1e6, "مليون", "مليونان", "ملايين"],
    [1e3, "ألف", "ألفان", "آلاف"],
  ];
  const out: string[] = [];
  for (const [v, one, two, many] of scales) {
    const q = Math.floor(n / v);
    if (q) {
      const r = q % 100; // Arabic counted noun: 3..10 (by last two digits) take the plural
      out.push(q === 1 ? one : q === 2 ? two : r >= 3 && r <= 10 ? `${below1000(q)} ${many}` : `${below1000(q)} ${one}`);
      n %= v;
    }
  }
  if (n) out.push(below1000(n));
  return out.join(" و");
}
