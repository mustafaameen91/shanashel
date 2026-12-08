import { fail } from "@/lib/mobile";
import { UploadError, saveImage } from "@/lib/files";
import { absUrl, ok, originOf, staffRoute } from "@/lib/mobile-agency";

// POST /api/v1/agency/media — multipart `file`; stored as public WebP. Returns an absolute URL.
export const POST = staffRoute(async (req) => {
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return fail(400, "no_file");
  try {
    const url = await saveImage(withImageType(file), { visibility: "public", folder: "listings" });
    return ok({ url: absUrl(originOf(req), url) }, 201);
  } catch (e) {
    if (e instanceof UploadError) return fail(400, "invalid_file", e.message);
    throw e;
  }
});

// Dart's MultipartFile.fromPath sends application/octet-stream; infer from the extension
// (sharp still refuses anything that is not really an image).
const EXT: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic", heif: "image/heif", avif: "image/avif" };
function withImageType(f: File) {
  if (f.type.startsWith("image/")) return f;
  const type = EXT[f.name.split(".").pop()?.toLowerCase() ?? ""] ?? "image/jpeg";
  return new File([f], f.name, { type });
}
