import { z } from "zod";
import { prisma } from "@/lib/db";
import { body, fail } from "@/lib/mobile";
import { ok, requireMobile, toUser } from "@/lib/mobile-serializers";

const schema = z.object({ name: z.string().trim().min(1).max(80) });

/** PATCH /me/profile { name } */
export async function PATCH(req: Request) {
  const user = await requireMobile(req);
  if (user instanceof Response) return user;
  const parsed = schema.safeParse(await body(req));
  if (!parsed.success) return fail(400, "invalid_body");
  return ok(toUser(await prisma.user.update({ where: { id: user.id }, data: { name: parsed.data.name } })));
}
