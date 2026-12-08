import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

/**
 * Upload storage. Files live under ./storage (never inside /public, so nothing is
 * served without going through a route):
 *   storage/public/...   served by /media/...   (listing photos, logos, banners)
 *   storage/private/<agencyId>/... served by /files/... after an agency/admin check
 * Images are ALWAYS re-encoded to WebP (hard rule #8: never ship an original upload).
 */
const ROOT = path.join(process.cwd(), "storage");
const MAX_IMAGE = 15 * 1024 * 1024;
const MAX_DOC = 10 * 1024 * 1024;
const IMAGE_MIME = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "image/avif"];
const DOC_MIME = [...IMAGE_MIME, "application/pdf"];

export class UploadError extends Error {}

type Scope = { visibility: "public"; folder: string } | { visibility: "private"; agencyId: string; folder: string };

function dirFor(scope: Scope) {
  return scope.visibility === "public"
    ? path.join(ROOT, "public", scope.folder)
    : path.join(ROOT, "private", scope.agencyId, scope.folder);
}

function urlFor(scope: Scope, name: string) {
  return scope.visibility === "public"
    ? `/media/${scope.folder}/${name}`
    : `/files/${scope.agencyId}/${scope.folder}/${name}`;
}

/** Resize to max 1600px and store as WebP. Returns the URL to save in the DB. */
export async function saveImage(file: File, scope: Scope, maxSide = 1600): Promise<string> {
  if (!file || file.size === 0) throw new UploadError("لم يتم اختيار ملف");
  if (file.size > MAX_IMAGE) throw new UploadError("حجم الصورة أكبر من ١٥ ميغابايت");
  if (!IMAGE_MIME.includes(file.type)) throw new UploadError("نوع الصورة غير مدعوم (JPG أو PNG أو WEBP أو HEIC)");
  const buf = Buffer.from(await file.arrayBuffer());
  let out: Buffer;
  try {
    out = await sharp(buf).rotate().resize(maxSide, maxSide, { fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
  } catch {
    throw new UploadError("تعذّرت قراءة الصورة");
  }
  const dir = dirFor(scope);
  await mkdir(dir, { recursive: true });
  const name = `${randomUUID()}.webp`;
  await writeFile(path.join(dir, name), out);
  return urlFor(scope, name);
}

/** Receipts / attachments: images become WebP, PDFs are stored as-is. */
export async function saveDocument(file: File, scope: Scope): Promise<{ url: string; mime: string; size: number; originalName: string }> {
  if (!file || file.size === 0) throw new UploadError("لم يتم اختيار ملف");
  if (file.size > MAX_DOC) throw new UploadError("حجم الملف أكبر من ١٠ ميغابايت");
  if (!DOC_MIME.includes(file.type)) throw new UploadError("نوع الملف غير مدعوم (صورة أو PDF)");
  if (file.type !== "application/pdf") {
    const url = await saveImage(file, scope, 2000);
    return { url, mime: "image/webp", size: file.size, originalName: file.name };
  }
  const dir = dirFor(scope);
  await mkdir(dir, { recursive: true });
  const name = `${randomUUID()}.pdf`;
  await writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  return { url: urlFor(scope, name), mime: "application/pdf", size: file.size, originalName: file.name };
}

/** Delete a stored file by its URL. Missing files are ignored. */
export async function removeFile(url: string | null | undefined) {
  const p = url ? diskPath(url) : null;
  if (p) await unlink(p).catch(() => {});
}

/** URL -> absolute disk path, refusing anything that escapes ./storage. */
export function diskPath(url: string): string | null {
  const m = url.match(/^\/(media|files)\/(.+)$/);
  if (!m) return null;
  const base = m[1] === "media" ? path.join(ROOT, "public") : path.join(ROOT, "private");
  const abs = path.normalize(path.join(base, m[2]));
  return abs.startsWith(base + path.sep) ? abs : null;
}

export async function readStored(url: string) {
  const p = diskPath(url);
  if (!p) return null;
  try {
    return await readFile(p);
  } catch {
    return null;
  }
}

export const mimeOf = (url: string) =>
  url.endsWith(".pdf") ? "application/pdf" : url.endsWith(".webp") ? "image/webp" : "application/octet-stream";
