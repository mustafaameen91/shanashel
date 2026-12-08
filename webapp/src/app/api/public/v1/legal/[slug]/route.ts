import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { ok } from "@/lib/mobile-serializers";

/** GET /legal/:slug: privacy | terms | about. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const doc = await prisma.legalDoc.findUnique({ where: { slug } });
  if (!doc) return fail(404, "not_found");
  return ok({ slug: doc.slug, titleAr: doc.titleAr, bodyAr: doc.bodyAr, version: doc.version, updatedAtMillis: doc.updatedAt.getTime() });
}
