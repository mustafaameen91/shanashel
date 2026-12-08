import { consumeOtp } from "@/lib/mobile";
import { fail } from "@/lib/mobile";

/** consumeOtp outcome → the old API's error codes (otp_expired | otp_locked | otp_invalid), or null when ok. */
export async function otpError(phone: string, code: string) {
  const r = await consumeOtp(phone, code);
  if (r === "ok") return null;
  if (r === "invalid") return fail(401, "otp_invalid");
  return fail(400, r === "expired" ? "otp_expired" : "otp_locked");
}
