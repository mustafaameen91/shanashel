import { z } from "zod";
import { prisma } from "@/lib/db";
import { normalizePhone } from "@/lib/format";
import { body, fail, issueOtp, showDevCode } from "@/lib/mobile";
import { ok, requireMobile } from "@/lib/mobile-serializers";

const schema = z.object({ phone: z.string().min(6).max(20) });

/** POST /me/phone/request { phone }: start a change-number, OTP to the NEW number. */
export async function POST(req: Request) {
  const user = await requireMobile(req);
  if (user instanceof Response) return user;
  const parsed = schema.safeParse(await body(req));
  if (!parsed.success) return fail(400, "invalid_body");
  const phone = normalizePhone(parsed.data.phone);
  if (!phone) return fail(400, "invalid_phone");
  if (phone === user.phone) return fail(400, "same_number");
  if (await prisma.user.count({ where: { phone } })) return fail(409, "number_taken");
  const r = await issueOtp(phone);
  if ("error" in r) return fail(429, r.error);
  return ok({ phone, ...(showDevCode() ? { devCode: r.code } : {}) });
}
