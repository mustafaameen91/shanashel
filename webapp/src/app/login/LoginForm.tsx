"use client";

import { useActionState, useRef } from "react";
import { ArrowLeft, LoaderCircle, ShieldCheck } from "lucide-react";
import { requestCode, verifyCode, type OtpState } from "./actions";

const DEMO = [
  { phone: "07700000009", label: "إدارة المنصة", who: "مشرف شناشيل" },
  { phone: "07700000001", label: "مالك الشركة", who: "النخبة العقارية" },
  { phone: "07700000004", label: "المحاسب", who: "النخبة العقارية" },
  { phone: "07700000002", label: "وكيل مبيعات", who: "النخبة العقارية" },
];

export function LoginForm({ demo }: { demo: boolean }) {
  const [phoneState, sendAction, sending] = useActionState<OtpState, FormData>(requestCode, { step: "phone" });
  const [codeState, verifyAction, verifying] = useActionState<OtpState, FormData>(verifyCode, { step: "code" });
  const phoneRef = useRef<HTMLInputElement>(null);
  const onCode = phoneState.step === "code";

  return (
    <div className="w-full max-w-[400px]">
      <h1 className="text-displayS font-bold text-ink">تسجيل الدخول</h1>
      <p className="mt-2 text-slate">
        {onCode ? (
          <>أرسلنا رمزاً من ٦ أرقام إلى <span className="num font-medium text-ink">{phoneState.phone?.replace("+964", "0")}</span></>
        ) : (
          "لوحة الشركات العقارية وإدارة المنصة. الدخول برقم الموبايل."
        )}
      </p>

      {!onCode ? (
        <form action={sendAction} className="mt-8 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-caption font-medium text-ink">رقم الموبايل</span>
            <div className="flex overflow-hidden rounded-s border border-line bg-surface focus-within:border-petrol focus-within:ring-2 focus-within:ring-petrol/15">
              <input
                ref={phoneRef}
                name="phone"
                inputMode="tel"
                autoComplete="tel"
                placeholder="0770 123 4567"
                dir="ltr"
                required
                defaultValue={phoneState.phone?.replace("+964", "0")}
                className="num min-w-0 flex-1 bg-transparent px-3.5 py-3 text-bodyL outline-none placeholder:text-slate/60"
              />
              <span className="num grid place-items-center border-s border-line bg-paper px-3.5 text-caption text-slate">+964</span>
            </div>
          </label>
          {phoneState.error && (
            <p role="alert" className="text-caption text-flag">
              {phoneState.error}{" "}
              {phoneState.signup && (
                <a href={`/signup?phone=${phoneState.phone?.replace("+964", "0") ?? ""}`} className="font-medium underline">
                  سجّل شركتك الآن
                </a>
              )}
            </p>
          )}
          <button
            disabled={sending}
            className="flex w-full items-center justify-center gap-2 rounded-[12px] bg-gradient-to-l from-petrol to-emerald px-4 py-3 font-medium text-white shadow-[0_8px_20px_-8px_rgba(15,118,110,0.6)] transition-colors hover:from-petrolDeep hover:to-petrol disabled:opacity-60"
          >
            {sending ? <LoaderCircle className="size-4 animate-spin" /> : null}
            إرسال رمز الدخول
          </button>

          {demo && (
            <div className="pt-6">
              <p className="mb-2 text-caption text-slate">حسابات العرض التجريبي</p>
              <div className="grid grid-cols-2 gap-2">
                {DEMO.map((d) => (
                  <button
                    key={d.phone}
                    type="button"
                    onClick={() => phoneRef.current && (phoneRef.current.value = d.phone)}
                    className="rounded-s border border-line bg-surface px-3 py-2 text-start transition-colors hover:border-petrol/40 hover:bg-petrol/5"
                  >
                    <span className="block text-caption font-medium text-ink">{d.label}</span>
                    <span className="block text-micro text-slate">{d.who}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>
      ) : (
        <form action={verifyAction} className="mt-8 space-y-4">
          <input type="hidden" name="phone" value={phoneState.phone} />
          {phoneState.devCode && (
            <div className="flex items-center gap-2 rounded-s bg-petrol/8 px-3.5 py-2.5 text-caption text-petrolDeep">
              <ShieldCheck className="size-4 shrink-0" />
              وضع العرض: رمزك هو <span className="num font-mono font-medium tracking-widest">{phoneState.devCode}</span>
            </div>
          )}
          <input
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            autoFocus
            required
            dir="ltr"
            defaultValue={phoneState.devCode}
            placeholder="••••••"
            className="num w-full rounded-s border border-line bg-surface px-3.5 py-3 text-center font-mono text-displayS tracking-[0.5em] outline-none focus:border-petrol focus:ring-2 focus:ring-petrol/15"
          />
          {codeState.error && <p role="alert" className="text-caption text-flag">{codeState.error}</p>}
          <button
            disabled={verifying}
            className="flex w-full items-center justify-center gap-2 rounded-[12px] bg-gradient-to-l from-petrol to-emerald px-4 py-3 font-medium text-white shadow-[0_8px_20px_-8px_rgba(15,118,110,0.6)] transition-colors hover:from-petrolDeep hover:to-petrol disabled:opacity-60"
          >
            {verifying ? <LoaderCircle className="size-4 animate-spin" /> : null}
            دخول
          </button>
          <a href="/login" className="flex items-center justify-center gap-1.5 text-caption text-slate hover:text-ink">
            <ArrowLeft className="size-3.5 rotate-180" /> تغيير الرقم
          </a>
        </form>
      )}
    </div>
  );
}
