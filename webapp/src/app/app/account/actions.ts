"use server";
import { createHash, randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAgency } from "@/lib/session";
import { normalizePhone } from "@/lib/format";
import type { ActionResult } from "@/components/client";

// Same hashing as the login OTP (login/actions.ts) so challenges stay interchangeable.
const hash = (phone: string, code: string) => createHash("sha256").update(`${phone}:${code}:${process.env.SESSION_SECRET}`).digest("hex");

export async function updateName(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency();
  const r = z.string().trim().min(2, "اكتب اسمك").max(80, "الاسم طويل جداً").safeParse(form.get("name"));
  if (!r.success) return { error: r.error.issues[0].message };
  await prisma.user.update({ where: { id: user.id }, data: { name: r.data } });
  revalidatePath("/app", "layout");
  return { ok: true, message: "حُفظ الاسم" };
}

export type PhoneState = { step: "phone" | "code"; phone?: string; devCode?: string; error?: string; done?: boolean };

/** Step 1: send a code to the NEW number (proves the user owns it). */
export async function requestPhoneCode(_: PhoneState, form: FormData): Promise<PhoneState> {
  const user = await requireAgency();
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  if (!phone) return { step: "phone", error: "أدخل رقم موبايل عراقي صحيح، مثل 0770 123 4567" };
  if (phone === user.phone) return { step: "phone", error: "هذا رقمك الحالي" };
  if (await prisma.user.findUnique({ where: { phone }, select: { id: true } })) return { step: "phone", error: "هذا الرقم مسجَّل لحساب آخر في شناشيل" };
  const recent = await prisma.otpChallenge.count({ where: { phone, createdAt: { gt: new Date(Date.now() - 10 * 60_000) } } });
  if (recent >= 5) return { step: "phone", error: "طلبات كثيرة. حاول بعد 10 دقائق" };
  const code = String(randomInt(100000, 1000000));
  await prisma.otpChallenge.create({ data: { phone, codeHash: hash(phone, code), expiresAt: new Date(Date.now() + 5 * 60_000) } });
  // shortcut: no SMS provider yet (same as login); dev/demo shows the code on screen.
  const devCode = process.env.NODE_ENV !== "production" || process.env.DEMO_MODE === "1" ? code : undefined;
  return { step: "code", phone, devCode };
}

/** Step 2: verify the code, then switch the login phone. */
export async function verifyPhoneCode(prev: PhoneState, form: FormData): Promise<PhoneState> {
  const user = await requireAgency();
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  const code = String(form.get("code") ?? "").trim();
  if (!phone) return { step: "phone", error: "ابدأ من جديد" };
  const back = (error: string): PhoneState => ({ ...prev, step: "code", phone, error });
  const challenge = await prisma.otpChallenge.findFirst({ where: { phone, consumedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } });
  if (!challenge) return back("انتهت صلاحية الرمز. اطلب رمزاً جديداً");
  if (challenge.attempts >= 5) return back("محاولات كثيرة. اطلب رمزاً جديداً");
  if (challenge.codeHash !== hash(phone, code)) {
    await prisma.otpChallenge.update({ where: { id: challenge.id }, data: { attempts: { increment: 1 } } });
    return back("الرمز غير صحيح");
  }
  await prisma.otpChallenge.update({ where: { id: challenge.id }, data: { consumedAt: new Date() } });
  try {
    await prisma.user.update({ where: { id: user.id }, data: { phone } });
  } catch {
    return back("هذا الرقم مسجَّل لحساب آخر في شناشيل");
  }
  revalidatePath("/app/account");
  return { step: "phone", done: true };
}
