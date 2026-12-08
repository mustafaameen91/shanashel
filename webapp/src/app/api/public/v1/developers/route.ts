import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ok, originOf } from "@/lib/mobile-serializers";
import { DEVELOPER_WHERE, developerSelect, toDeveloper } from "./_shared";

/** GET /developers?q= */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim();
  const where: Prisma.DeveloperWhereInput = q ? { AND: [DEVELOPER_WHERE, { OR: [{ name: { contains: q } }, { taglineAr: { contains: q } }] }] } : DEVELOPER_WHERE;
  const rows = await prisma.developer.findMany({ where, select: developerSelect, orderBy: { createdAt: "asc" }, take: 100 });
  const origin = originOf(req);
  return ok(rows.map((d) => toDeveloper(d, origin)).sort((a, b) => b.units - a.units));
}
