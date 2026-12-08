"use server";

import { createHash, randomInt } from "node:crypto";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { createSession, destroySession } from "@/lib/session";
import { normalizePhone } from "@/lib/format";

const hash = (phone: string, code: string) =>
  createHash("sha256").update(`${phone}:${code}:${process.env.SESSION_SECRET}`).digest("hex");

export type OtpState = { step: "phone" | "code"; phone?: string; devCode?: string; error?: string; signup?: boolean };

export async function requestCode(_: OtpState, form: FormData): Promise<OtpState> {
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  if (!phone) return { step: "phone", error: "أدخل رقم موبايل عراقي صحيح، مثل 0770 123 4567" };

  // Only existing staff accounts can sign in to the dashboards.
  const user = await prisma.user.findUnique({ where: { phone } });
  if (!user || user.role === "SEEKER" || !user.isActive || !user.canLogin) {
    // Unknown (or seeker) numbers may open a new company account instead.
    if (!user || user.role === "SEEKER") return { step: "phone", phone, signup: true, error: "لا يوجد حساب شركة بهذا الرقم." };
    return { step: "phone", error: "لا يوجد حساب شركة أو إدارة بهذا الرقم" };
  }

  const recent = await prisma.otpChallenge.count({
    where: { phone, createdAt: { gt: new Date(Date.now() - 10 * 60_000) } },
  });
  if (recent >= 5) return { step: "phone", error: "طلبات كثيرة. حاول بعد ١٠ دقائق" };

  const code = String(randomInt(100000, 1000000));
  await prisma.otpChallenge.create({
    data: { phone, codeHash: hash(phone, code), expiresAt: new Date(Date.now() + 5 * 60_000) },
  });
  // shortcut: no SMS provider chosen yet (MEMORY D3); dev mode shows the code on screen.
  const devCode = process.env.NODE_ENV !== "production" || process.env.DEMO_MODE === "1" ? code : undefined;
  return { step: "code", phone, devCode };
}

export async function verifyCode(_: OtpState, form: FormData): Promise<OtpState> {
  const phone = String(form.get("phone") ?? "");
  const code = String(form.get("code") ?? "").trim();
  const back = (error: string): OtpState => ({ step: "code", phone, error });

  const challenge = await prisma.otpChallenge.findFirst({
    where: { phone, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!challenge) return back("انتهت صلاحية الرمز. اطلب رمزاً جديداً");
  if (challenge.attempts >= 5) return back("محاولات كثيرة. اطلب رمزاً جديداً");
  if (challenge.codeHash !== hash(phone, code)) {
    await prisma.otpChallenge.update({ where: { id: challenge.id }, data: { attempts: { increment: 1 } } });
    return back("الرمز غير صحيح");
  }
  await prisma.otpChallenge.update({ where: { id: challenge.id }, data: { consumedAt: new Date() } });

  const user = await prisma.user.update({
    where: { phone },
    data: { lastLoginAt: new Date() },
    include: { agency: true },
  });
  if (user.agency?.status === "SUSPENDED") return back("حساب الشركة موقوف. تواصل مع إدارة شناشيل");

  await createSession(user.id);
  redirect(user.role === "ADMIN" ? "/admin" : "/app");
}

export async function signOut() {
  await destroySession();
  redirect("/login");
}
