import { prisma } from "@/lib/db";
import { ok, PUBLIC_LISTING } from "@/lib/mobile-serializers";

/** POST /listings/:id/view: best-effort detail-page view counter; unknown ids are a silent no-op. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await prisma.listing.updateMany({ where: { id, ...PUBLIC_LISTING }, data: { viewsCount: { increment: 1 } } }).catch(() => undefined);
  return ok({ ok: true });
}
