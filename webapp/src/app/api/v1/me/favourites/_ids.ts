import { prisma } from "@/lib/db";

export const favouriteIds = async (userId: string) =>
  (await prisma.favourite.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, select: { listingId: true } })).map((r) => r.listingId);
