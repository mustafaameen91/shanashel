import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { apiAgencyUser, unauthorized } from "../_lib/auth";

/** Latest notifications for the bell dropdown. */
export async function GET(req: NextRequest) {
  const user = await apiAgencyUser();
  if (!user) return unauthorized();
  const take = Math.min(Math.max(Number(req.nextUrl.searchParams.get("take")) || 20, 1), 100);
  const items = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take,
    select: { id: true, type: true, title: true, body: true, link: true, isRead: true, createdAt: true },
  });
  return Response.json({ items });
}
