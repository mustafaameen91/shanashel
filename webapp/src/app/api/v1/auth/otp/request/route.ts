import { z } from "zod";
import { normalizePhone } from "@/lib/format";
import { body, fail, issueOtp, json, showDevCode } from "@/lib/mobile";

const schema = z.object({ phone: z.string().min(6).max(20) });

/** POST /auth/otp/request { phone } → { data: { sent, devCode? } } (seekers and staff alike). */
export async function POST(req: Request) {
  const parsed = schema.safeParse(await body(req));
  if (!parsed.success) return fail(400, "invalid_body");
  const phone = normalizePhone(parsed.data.phone);
  if (!phone) return fail(400, "invalid_phone");
  const r = await issueOtp(phone);
  if ("error" in r) return fail(429, r.error);
  return json({ data: { sent: true, ...(showDevCode() ? { devCode: r.code } : {}) } });
}
