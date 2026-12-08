import { z } from "zod";
import { prisma } from "@/lib/db";
import { normalizePhone } from "@/lib/format";
import { body, fail, json, signMobileToken } from "@/lib/mobile";
import { toUser } from "@/lib/mobile-serializers";
import { otpError } from "../../_otp";

const schema = z.object({ phone: z.string().min(6).max(20), code: z.string().min(4).max(8) });

/**
 * POST /auth/otp/verify { phone, code } → { data: { token, user } }.
 * A new phone becomes a SEEKER; existing users (staff included) keep their role.
 */
export async function POST(req: Request) {
  const parsed = schema.safeParse(await body(req));
  if (!parsed.success) return fail(400, "invalid_body");
  const phone = normalizePhone(parsed.data.phone);
  if (!phone) return fail(400, "invalid_phone");
  const err = await otpError(phone, parsed.data.code);
  if (err) return err;

  const user = await prisma.user.upsert({ where: { phone }, update: {}, create: { phone, name: "", role: "SEEKER" } });
  if (!user.isActive || !user.canLogin) return fail(403, "user_disabled");
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  return json({ data: { token: await signMobileToken(user), user: toUser(user) } });
}
