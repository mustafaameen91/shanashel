"use client";
import { useState } from "react";
import { Pencil, UserPlus } from "lucide-react";
import type { Role } from "@prisma/client";
import { ActionForm, Dialog, SubmitButton } from "@/components/client";
import { Field, Input, Select, btn } from "@/components/ui";
import { roleLabel, employmentLabel } from "@/lib/labels";
import { savePerson } from "./actions";

const ALL: Role[] = ["AGENCY_OWNER", "MANAGER", "ACCOUNTANT", "AGENT", "RENTAL_AGENT", "PARTNER", "REFERRAL", "EXTERNAL"];
const RECIPIENT_ONLY: Role[] = ["PARTNER", "REFERRAL", "EXTERNAL"];
const LOGIN: Role[] = ["AGENCY_OWNER", "MANAGER", "ACCOUNTANT", "AGENT", "RENTAL_AGENT"];

export type PersonFormValue = { id: string; name: string; role: Role; employmentType: "EMPLOYEE" | "FREELANCER"; phone: string; isActive: boolean };

export function PersonDialog({ actorRole, person, self }: { actorRole: Role; person?: PersonFormValue; self?: boolean }) {
  const accountant = actorRole === "ACCOUNTANT";
  const roles = accountant ? RECIPIENT_ONLY : ALL.filter((r) => r !== "AGENCY_OWNER" || actorRole === "AGENCY_OWNER" || person?.role === "AGENCY_OWNER");
  const [role, setRole] = useState<Role>(person?.role ?? (accountant ? "PARTNER" : "AGENT"));
  const login = LOGIN.includes(role);
  const roleLocked = self || (person?.role === "AGENCY_OWNER" && actorRole !== "AGENCY_OWNER");

  return (
    <Dialog
      title={person ? `تعديل ${person.name}` : "إضافة شخص"}
      trigger={(open) =>
        person ? (
          <button onClick={open} className={btn("secondary")}><Pencil className="size-4" /> تعديل</button>
        ) : (
          <button onClick={open} className={btn()}><UserPlus className="size-4" /> إضافة شخص</button>
        )
      }
    >
      {(close) => (
        <ActionForm action={savePerson} onSuccess={person ? close : undefined} resetOnSuccess={!person} className="space-y-4">
          {person && <input type="hidden" name="id" value={person.id} />}
          {accountant && <p className="rounded-s bg-petrol/5 px-3 py-2 text-caption text-petrol">يمكنك إضافة الشركاء والمُحيلين والجهات الخارجية فقط، كمستفيدين من العمولات.</p>}
          <Field label="الاسم الكامل">
            <Input name="name" required minLength={2} maxLength={80} defaultValue={person?.name} placeholder="مثال: مصطفى الكناني" autoFocus />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="الدور" hint={roleLocked ? "لا يمكن تغيير هذا الدور من هنا." : login ? "يسجّل الدخول للوحة الشركة." : "مستفيد من العمولات فقط، دون دخول."}>
              {roleLocked && <input type="hidden" name="role" value={role} />}
              <Select
                name={roleLocked ? undefined : "role"}
                value={role}
                disabled={roleLocked}
                onChange={(e) => setRole(e.target.value as Role)}
                options={(roleLocked ? [role] : roles).map((r) => ({ value: r, label: roleLabel[r] }))}
              />
            </Field>
            <Field label="نوع التوظيف">
              <Select name="employmentType" defaultValue={person?.employmentType ?? "EMPLOYEE"} options={(["EMPLOYEE", "FREELANCER"] as const).map((v) => ({ value: v, label: employmentLabel[v] }))} />
            </Field>
          </div>
          <Field
            label={login ? "رقم الهاتف (مطلوب)" : "رقم الهاتف (اختياري)"}
            hint={login ? "يدخل بهذا الرقم برمز تحقق. إن كان للرقم حساب باحث في شناشيل يُربط بالشركة." : "للتواصل فقط."}
          >
            <Input name="phone" required={login} inputMode="tel" dir="ltr" className="num text-end" defaultValue={person?.phone} placeholder="0770 123 4567" />
          </Field>
          {person && !self && (
            <label className="flex items-center gap-2 text-body text-ink">
              <input type="checkbox" name="isActive" defaultChecked={person.isActive} className="size-4 accent-petrol" /> الحساب فعّال
            </label>
          )}
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <button type="button" onClick={close} className={btn("ghost")}>إغلاق</button>
            <SubmitButton pendingLabel="جارٍ الحفظ...">{person ? "حفظ التغييرات" : "إضافة الشخص"}</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Dialog>
  );
}
