import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { ok, parseBody, staffRoute } from "@/lib/mobile-agency";

const schema = z.object({ ids: z.array(z.string()).max(500).optional(), all: z.boolean().optional() });

// POST /api/v1/agency/notifications/read {ids:[...]} | {all:true} — only the caller's own rows.
export const POST = staffRoute(async (req, user) => {
  const b = await parseBody(req, schema);
  if (!b.all && !b.ids?.length) return fail(400, "invalid_body", "أرسل ids أو all");
  const { count } = await prisma.notification.updateMany({
    where: { userId: user.id, isRead: false, ...(b.all ? {} : { id: { in: b.ids } }) },
    data: { isRead: true },
  });
  return ok({ updated: count });
});
