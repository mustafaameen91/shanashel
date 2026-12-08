import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ok, originOf } from "@/lib/mobile-serializers";
import { BROKER_WHERE, brokerSelect, toBrokers } from "./_shared";

/** GET /brokers?q=: agents of accepted agencies, most deals first. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim();
  const where: Prisma.UserWhereInput = q ? { ...BROKER_WHERE, OR: [{ name: { contains: q } }, { agency: { is: { nameAr: { contains: q } } } }] } : BROKER_WHERE;
  const rows = await prisma.user.findMany({ where, select: brokerSelect, orderBy: { createdAt: "asc" }, take: 100 });
  const brokers = await toBrokers(rows, originOf(req));
  return ok(brokers.sort((a, b) => b.deals - a.deals || b.listings - a.listings));
}
