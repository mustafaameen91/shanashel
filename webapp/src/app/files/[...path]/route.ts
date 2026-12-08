import { currentUser } from "@/lib/session";
import { readStored, mimeOf } from "@/lib/files";

// Private uploads: /files/<agencyId>/... — only that agency's staff or a platform admin.
export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const parts = (await params).path;
  const user = await currentUser();
  if (!user || (user.role !== "ADMIN" && user.agencyId !== parts[0])) return new Response("Forbidden", { status: 403 });
  const url = `/files/${parts.join("/")}`;
  const buf = await readStored(url);
  if (!buf) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(buf), { headers: { "Content-Type": mimeOf(url), "Cache-Control": "private, max-age=3600" } });
}
