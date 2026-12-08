import { z } from "zod";
import { prisma } from "@/lib/db";
import { body, fail } from "@/lib/mobile";
import { ok, requireMobile } from "@/lib/mobile-serializers";
import { favouriteIds } from "../_ids";

const schema = z.object({ listingIds: z.array(z.string().max(40)).max(200) });

/** POST /me/favourites/merge { listingIds }: fold anonymous favourites in on sign-in; returns the full id list. */
export async function POST(req: Request) {
  const user = await requireMobile(req);
  if (user instanceof Response) return user;
  const parsed = schema.safeParse(await body(req));
  if (!parsed.success) return fail(400, "invalid_body");
  if (parsed.data.listingIds.length) {
    const real = await prisma.listing.findMany({ where: { id: { in: parsed.data.listingIds } }, select: { id: true } });
    await prisma.favourite.createMany({ data: real.map((l) => ({ userId: user.id, listingId: l.id })), skipDuplicates: true });
  }
  return ok(await favouriteIds(user.id));
}
