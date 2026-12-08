"use server";
import { createHash, randomInt } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSession } from "@/lib/session";
import { normalizePhone } from "@/lib/format";
import { uniqueSlug } from "@/lib/onboarding";

// Same hashing as login/actions.ts so one OtpChallenge table serves both flows.
const hash = (phone: string, code: string) => createHash("sha256").update(`${phone}:${code}:${process.env.SESSION_SECRET}`).digest("hex");
const key = new TextEncoder().encode(process.env.SESSION_SECRET);
const COOKIE = "shn_signup"; // proves the phone was verified, for the name step only

export type SignupState = { step: "phone" | "code" | "name"; phone?: string; devCode?: string; error?: string; existing?: boolean };

/** Staff accounts (anyone who can already sign in to a dashboard) must log in instead. */
async function staffAccount(phone: string) {
  const u = await prisma.user.findUnique({ where: { phone } });
  return u && u.role !== "SEEKER" && u.canLogin ? u : null;
}

export async function sendSignupCode(_: SignupState, form: FormData): Promise<SignupState> {
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  if (!phone) return { step: "phone", error: "أدخل رقم موبايل عراقي صحيح، مثل 0770 123 4567" };
  if (await staffAccount(phone)) return { step: "phone", phone, existing: true, error: "هذا الرقم مسجّل مسبقاً في شناشيل. سجّل الدخول به." };
  const recent = await prisma.otpChallenge.count({ where: { phone, createdAt: { gt: new Date(Date.now() - 10 * 60_000) } } });
  if (recent >= 5) return { step: "phone", phone, error: "طلبات كثيرة. حاول بعد ١٠ دقائق" };
  const code = String(randomInt(100000, 1000000));
  await prisma.otpChallenge.create({ data: { phone, codeHash: hash(phone, code), expiresAt: new Date(Date.now() + 5 * 60_000) } });
  // shortcut: no SMS provider chosen yet (MEMORY D3); dev/demo mode shows the code on screen.
  const devCode = process.env.NODE_ENV !== "production" || process.env.DEMO_MODE === "1" ? code : undefined;
  return { step: "code", phone, devCode };
}

export async function verifySignupCode(_: SignupState, form: FormData): Promise<SignupState> {
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  const code = String(form.get("code") ?? "").trim();
  if (!phone) return { step: "phone", error: "ابدأ من جديد بإدخال رقمك" };
  const back = (error: string): SignupState => ({ step: "code", phone, error });
  const ch = await prisma.otpChallenge.findFirst({ where: { phone, consumedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } });
  if (!ch) return back("انتهت صلاحية الرمز. اطلب رمزاً جديداً");
  if (ch.attempts >= 5) return back("محاولات كثيرة. اطلب رمزاً جديداً");
  if (ch.codeHash !== hash(phone, code)) {
    await prisma.otpChallenge.update({ where: { id: ch.id }, data: { attempts: { increment: 1 } } });
    return back("الرمز غير صحيح");
  }
  await prisma.otpChallenge.update({ where: { id: ch.id }, data: { consumedAt: new Date() } });
  const token = await new SignJWT({ phone }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("30m").sign(key);
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/signup", maxAge: 1800 });
  return { step: "name", phone };
}

const nameSchema = z.object({
  name: z.string().trim().min(3, "اكتب اسمك الكامل").max(80, "الاسم طويل جداً"),
  companyName: z.string().trim().min(2, "اكتب اسم الشركة").max(120, "اسم الشركة طويل جداً"),
});

export async function completeSignup(prev: SignupState, form: FormData): Promise<SignupState> {
  const jar = await cookies();
  let phone: string;
  try {
    const { payload } = await jwtVerify(jar.get(COOKIE)?.value ?? "", key);
    phone = String(payload.phone);
  } catch {
    return { step: "phone", error: "انتهت مهلة التسجيل. أدخل رقمك من جديد" };
  }
  const r = nameSchema.safeParse(Object.fromEntries(form));
  if (!r.success) return { ...prev, step: "name", error: r.error.issues[0]?.message };
  if (await staffAccount(phone)) return { step: "phone", phone, existing: true, error: "هذا الرقم مسجّل مسبقاً في شناشيل. سجّل الدخول به." };

  const slug = await uniqueSlug(r.data.companyName);
  const userId = await prisma.$transaction(async (tx) => {
    // DRAFT until the application is submitted; requireAgency routes DRAFT agencies to /apply.
    const agency = await tx.agency.create({ data: { nameAr: r.data.companyName, slug, status: "DRAFT", phone } });
    const data = { name: r.data.name, role: "AGENCY_OWNER" as const, agencyId: agency.id, canLogin: true, isActive: true, lastLoginAt: new Date() };
    // A marketplace seeker who opens a company keeps their account.
    const u = await tx.user.upsert({ where: { phone }, create: { phone, ...data }, update: data });
    return u.id;
  });
  jar.delete({ name: COOKIE, path: "/signup" });
  await createSession(userId);
  redirect("/apply");
}
