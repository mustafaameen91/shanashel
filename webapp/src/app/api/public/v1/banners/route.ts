import { prisma } from "@/lib/db";
import { abs, ok, originOf } from "@/lib/mobile-serializers";

/** GET /banners: active home banners, ordered. */
export async function GET(req: Request) {
  const rows = await prisma.homeBanner.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, titleAr: true, subtitleAr: true, imageUrl: true, linkType: true, linkValue: true },
  });
  const origin = originOf(req);
  return ok(rows.map((b) => ({ ...b, imageUrl: abs(origin, b.imageUrl) })));
}
