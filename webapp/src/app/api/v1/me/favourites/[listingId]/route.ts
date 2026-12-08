import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { ok, requireMobile } from "@/lib/mobile-serializers";

type Ctx = { params: Promise<{ listingId: string }> };

export async function PUT(req: Request, { params }: Ctx) {
  const user = await requireMobile(req);
  if (user instanceof Response) return user;
  const { listingId } = await params;
  if (!(await prisma.listing.count({ where: { id: listingId } }))) return fail(404, "listing_not_found");
  await prisma.favourite.upsert({ where: { userId_listingId: { userId: user.id, listingId } }, update: {}, create: { userId: user.id, listingId } });
  return ok({ ok: true });
}

export async function DELETE(req: Request, { params }: Ctx) {
  const user = await requireMobile(req);
  if (user instanceof Response) return user;
  const { listingId } = await params;
  await prisma.favourite.deleteMany({ where: { userId: user.id, listingId } });
  return ok({ ok: true });
}
