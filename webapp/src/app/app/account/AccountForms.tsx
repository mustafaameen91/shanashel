"use client";
import { useActionState, useState } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/client";
import { Field, Input, btn } from "@/components/ui";
import { requestPhoneCode, updateName, verifyPhoneCode, type PhoneState } from "./actions";

export function NameForm({ name }: { name: string }) {
  return (
    <ActionForm action={updateName} className="flex flex-wrap items-end gap-3">
      <Field label="الاسم الكامل" className="min-w-64 flex-1">
        <Input name="name" defaultValue={name} required minLength={2} maxLength={80} />
      </Field>
      <SubmitButton pendingLabel="جارٍ الحفظ...">حفظ الاسم</SubmitButton>
    </ActionForm>
  );
}

/** Two steps: new number -> code sent to it -> verified switch. */
export function PhoneForm() {
  const [key, setKey] = useState(0);
  return <PhoneSteps key={key} restart={() => setKey((k) => k + 1)} />;
}

function PhoneSteps({ restart }: { restart: () => void }) {
  const [req, requestAction] = useActionState(requestPhoneCode, { step: "phone" } as PhoneState);
  const [ver, verifyAction] = useActionState(verifyPhoneCode, { step: "code" } as PhoneState);
  const error = (s: PhoneState) =>
    s.error && (
      <p role="alert" className="mt-3 flex items-center gap-1.5 text-caption text-flag">
        <AlertCircle className="size-4 shrink-0" /> {s.error}
      </p>
    );

  if (ver.done)
    return (
      <div>
        <p role="status" className="flex items-center gap-1.5 text-body text-gain">
          <CheckCircle2 className="size-4" /> تم تغيير رقم الهاتف. استخدم الرقم الجديد في الدخول القادم.
        </p>
        <button onClick={restart} className={`${btn("ghost", "sm")} mt-2`}>تغيير مرة أخرى</button>
      </div>
    );

  if (req.step === "code" && req.phone)
    return (
      <form action={verifyAction}>
        <input type="hidden" name="phone" value={req.phone} />
        <p className="mb-3 text-caption text-slate">
          أرسلنا رمز تحقق إلى <bdi className="num text-ink">{req.phone.replace(/^\+964/, "0")}</bdi>. أدخله لتأكيد الرقم الجديد.
          {req.devCode && <> (رمز التجربة: <bdi className="num font-medium text-ink">{req.devCode}</bdi>)</>}
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <Field label="رمز التحقق" className="w-44">
            <Input name="code" required inputMode="numeric" pattern="\d{6}" maxLength={6} dir="ltr" className="num text-center tracking-[0.3em]" autoFocus />
          </Field>
          <SubmitButton pendingLabel="جارٍ التحقق...">تأكيد الرقم</SubmitButton>
          <button type="button" onClick={restart} className={btn("ghost")}>رقم آخر</button>
        </div>
        {error(ver)}
      </form>
    );

  return (
    <form action={requestAction}>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="الرقم الجديد" className="w-60">
          <Input name="phone" required inputMode="tel" dir="ltr" className="num text-end" placeholder="0770 123 4567" />
        </Field>
        <SubmitButton pendingLabel="جارٍ الإرسال...">إرسال رمز التحقق</SubmitButton>
      </div>
      {error(req)}
    </form>
  );
}
