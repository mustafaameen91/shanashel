// Mobile API helpers (Flutter seeker + agent apps). Bearer-token auth, JSON in/out.
// Tokens are HS256 JWTs signed with SESSION_SECRET, same as the old Express API's JWT
// (payload { sub: userId, role }), so the apps' existing auth flow keeps working.
import { createHash, randomInt } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import type { Role } from "@prisma/client";
import { prisma } from "./db";

const key = new TextEncoder().encode(process.env.SESSION_SECRET);

export async function signMobileToken(user: { id: string; role: Role }) {
  return new SignJWT({ role: user.role }).setProtectedHeader({ alg: "HS256" }).setSubject(user.id).setIssuedAt().setExpirationTime("30d").sign(key);
}

/** The user behind `Authorization: Bearer <token>`, or null. Inactive users are refused. */
export async function mobileUser(req: Request) {
  const h = req.headers.get("authorization") ?? "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : null;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key);
    const user = await prisma.user.findUnique({ where: { id: String(payload.sub) }, include: { agency: true } });
    return user && user.isActive ? user : null;
  } catch {
    return null;
  }
}
export type MobileUser = NonNullable<Awaited<ReturnType<typeof mobileUser>>>;

/** JSON response; BigInt/Decimal are converted to numbers. */
export function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data, (_, v) => (typeof v === "bigint" ? Number(v) : v && typeof v === "object" && v.constructor?.name === "Decimal" ? Number(v) : v)), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}
/** Error in the old API's shape: { error: "snake_case_code", message? }. */
export const fail = (status: number, error: string, message?: string) => json({ error, ...(message ? { message } : {}) }, status);

export async function body<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    return {} as T;
  }
}

// ── OTP (shared by both apps) ─────────────────────────────────────────────

const otpHash = (phone: string, code: string) => createHash("sha256").update(`${phone}:${code}:${process.env.SESSION_SECRET}`).digest("hex");
export const showDevCode = () => process.env.NODE_ENV !== "production" || process.env.DEMO_MODE === "1";

/** Create a 6-digit code (5-minute life, max 5 per 10 minutes). Returns the code or a rate-limit error. */
export async function issueOtp(phone: string): Promise<{ code: string } | { error: "rate_limited" }> {
  const recent = await prisma.otpChallenge.count({ where: { phone, createdAt: { gt: new Date(Date.now() - 10 * 60_000) } } });
  if (recent >= 5) return { error: "rate_limited" };
  const code = String(randomInt(100000, 1000000));
  await prisma.otpChallenge.create({ data: { phone, codeHash: otpHash(phone, code), expiresAt: new Date(Date.now() + 5 * 60_000) } });
  // shortcut: no SMS provider yet; DEMO_MODE returns the code to the app (see showDevCode).
  return { code };
}

/** Check and consume the newest live code. */
export async function consumeOtp(phone: string, code: string): Promise<"ok" | "expired" | "too_many_attempts" | "invalid"> {
  const c = await prisma.otpChallenge.findFirst({ where: { phone, consumedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } });
  if (!c) return "expired";
  if (c.attempts >= 5) return "too_many_attempts";
  if (c.codeHash !== otpHash(phone, code.trim())) {
    await prisma.otpChallenge.update({ where: { id: c.id }, data: { attempts: { increment: 1 } } });
    return "invalid";
  }
  await prisma.otpChallenge.update({ where: { id: c.id }, data: { consumedAt: new Date() } });
  return "ok";
}
