"use client";
import { useActionState } from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Field, Input } from "@/components/ui";
import { SubmitButton } from "@/components/client";
import { completeSignup, sendSignupCode, verifySignupCode, type SignupState } from "./actions";

const local = (p?: string) => p?.replace("+964", "0");

export function SignupForm({ initialPhone }: { initialPhone?: string }) {
  const [sent, send] = useActionState<SignupState, FormData>(sendSignupCode, { step: "phone", phone: initialPhone });
  const [verified, verify] = useActionState<SignupState, FormData>(verifySignupCode, { step: "code" });
  const [named, complete] = useActionState<SignupState, FormData>(completeSignup, { step: "name" });

  // Each step's action returns the next step; a later step can send the user back to the phone.
  const restart = named.step === "phone" || verified.step === "phone";
  const step = restart ? "phone" : verified.step === "name" ? "name" : sent.step === "code" ? "code" : "phone";
  const phone = verified.phone ?? sent.phone;
  const phoneError = restart ? (named.error ?? verified.error) : sent.error;
  // ponytail: once a later step bounces back, the user restarts via a full reload (state lives per step).
  const existing = sent.existing || named.existing;

  return (
    <div className="w-full max-w-[400px]">
      <ol className="mb-6 flex gap-1.5" aria-label="خطوات التسجيل">
        {["رقم الموبايل", "رمز التحقق", "بياناتك"].map((s, i) => (
          <li key={s} className={`h-1 flex-1 rounded-full ${i <= ["phone", "code", "name"].indexOf(step) ? "bg-petrol" : "bg-line"}`}>
            <span className="sr-only">{s}</span>
          </li>
        ))}
      </ol>
      <h1 className="text-displayS font-bold text-ink">
        {step === "name" ? "عرّفنا بك وبشركتك" : "سجّل شركتك في شناشيل"}
      </h1>
      <p className="mt-2 text-slate">
        {step === "phone" && "تجربة كاملة مجانية لمدة 14 يوماً، بلا بطاقة دفع. الدخول برقم الموبايل."}
        {step === "code" && <>أرسلنا رمزاً من ٦ أرقام إلى <span className="num font-medium text-ink">{local(phone)}</span></>}
        {step === "name" && "بعدها تكمل طلب الانضمام ومستندات الشركة."}
      </p>

      {restart && (
        <p role="alert" className="mt-8 rounded-s bg-flag/10 px-3.5 py-2.5 text-caption text-flag">
          {phoneError} {existing ? <Link href="/login" className="font-medium underline">تسجيل الدخول</Link> : <a href="/signup" className="font-medium underline">ابدأ من جديد</a>}
        </p>
      )}

      {step === "phone" && !restart && (
        <form action={send} className="mt-8 space-y-4">
          <Field label="رقم الموبايل">
            <Input name="phone" inputMode="tel" autoComplete="tel" dir="ltr" required placeholder="0770 123 4567" defaultValue={local(phone)} className="num py-3 text-bodyL" />
          </Field>
          {phoneError && (
            <p role="alert" className="text-caption text-flag">
              {phoneError} {existing && <Link href="/login" className="font-medium underline">تسجيل الدخول</Link>}
            </p>
          )}
          <SubmitButton className="w-full py-3">إرسال رمز التحقق</SubmitButton>
        </form>
      )}

      {step === "code" && (
        <form action={verify} className="mt-8 space-y-4">
          <input type="hidden" name="phone" value={phone} />
          {sent.devCode && (
            <p className="flex items-center gap-2 rounded-s bg-petrol/8 px-3.5 py-2.5 text-caption text-petrolDeep">
              <ShieldCheck className="size-4 shrink-0" /> وضع العرض: رمزك هو <span className="num font-mono font-medium tracking-widest">{sent.devCode}</span>
            </p>
          )}
          <Input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus required dir="ltr" defaultValue={sent.devCode} placeholder="••••••" aria-label="رمز التحقق" className="num py-3 text-center font-mono text-displayS tracking-[0.5em]" />
          {verified.error && <p role="alert" className="text-caption text-flag">{verified.error}</p>}
          <SubmitButton className="w-full py-3">تحقق</SubmitButton>
          <a href="/signup" className="flex items-center justify-center gap-1.5 text-caption text-slate hover:text-ink">
            <ArrowLeft className="size-3.5 rotate-180" /> تغيير الرقم
          </a>
        </form>
      )}

      {step === "name" && (
        <form action={complete} className="mt-8 space-y-4">
          <Field label="اسمك الكامل" hint="تصبح مالك حساب الشركة.">
            <Input name="name" required minLength={3} maxLength={80} autoFocus autoComplete="name" />
          </Field>
          <Field label="اسم الشركة">
            <Input name="companyName" required minLength={2} maxLength={120} placeholder="مثال: النخبة العقارية" />
          </Field>
          {named.error && <p role="alert" className="text-caption text-flag">{named.error}</p>}
          <SubmitButton className="w-full py-3" pendingLabel="جارٍ إنشاء الحساب...">متابعة إلى طلب الانضمام</SubmitButton>
        </form>
      )}

      <p className="mt-8 text-caption text-slate">
        لديك حساب؟ <Link href="/login" className="font-medium text-petrol hover:underline">تسجيل الدخول</Link>
      </p>
    </div>
  );
}
