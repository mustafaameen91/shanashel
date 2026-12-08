import { readStored, mimeOf } from "@/lib/files";

// Public uploads (listing photos, logos, banners). Always processed WebP.
export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const url = `/media/${(await params).path.join("/")}`;
  const buf = await readStored(url);
  if (!buf) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(buf), {
    headers: { "Content-Type": mimeOf(url), "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
