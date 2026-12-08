import { z } from "zod";
import { prisma } from "@/lib/db";
import { normalizePhone } from "@/lib/format";
import { body, fail } from "@/lib/mobile";
import { ok, requireMobile, toUser } from "@/lib/mobile-serializers";
import { otpError } from "../../../auth/_otp";

const schema = z.object({ phone: z.string().min(6).max(20), code: z.string().min(4).max(8) });

/** POST /me/phone/verify { phone, code }: confirm the OTP and switch the number. */
export async function POST(req: Request) {
  const user = await requireMobile(req);
  if (user instanceof Response) return user;
  const parsed = schema.safeParse(await body(req));
  if (!parsed.success) return fail(400, "invalid_body");
  const phone = normalizePhone(parsed.data.phone);
  if (!phone) return fail(400, "invalid_phone");
  const err = await otpError(phone, parsed.data.code);
  if (err) return err;
  if (await prisma.user.count({ where: { phone } })) return fail(409, "number_taken");
  const updated = await prisma.user.update({ where: { id: user.id }, data: { phone } }).catch(() => null); // unique race → taken
  return updated ? ok(toUser(updated)) : fail(409, "number_taken");
}
