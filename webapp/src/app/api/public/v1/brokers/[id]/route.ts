import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { listingSelect, ok, originOf, PUBLIC_LISTING, toListing } from "@/lib/mobile-serializers";
import { BROKER_WHERE, brokerSelect, toBrokers } from "../_shared";

/** GET /brokers/:id: profile + `properties` (the agency's public listings; `listings` is the count). */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const row = await prisma.user.findFirst({ where: { id, ...BROKER_WHERE }, select: brokerSelect });
  if (!row) return fail(404, "broker_not_found");
  const origin = originOf(req);
  const [[broker], listings] = await Promise.all([
    toBrokers([row], origin),
    prisma.listing.findMany({ where: { ...PUBLIC_LISTING, agencyId: row.agencyId! }, select: listingSelect, orderBy: { createdAt: "desc" }, take: 50 }),
  ]);
  return ok({ ...broker, properties: listings.map((l) => toListing(l, origin)) });
}
