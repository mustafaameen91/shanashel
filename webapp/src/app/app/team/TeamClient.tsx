"use client";
import { UserPlus } from "lucide-react";
import { ActionForm, Dialog, SubmitButton } from "@/components/client";
import { Field, Input, Select, btn } from "@/components/ui";
import { addMember, changeRole } from "./actions";

const roles = [
  { value: "AGENT", label: "وكيل مبيعات" },
  { value: "MANAGER", label: "مدير" },
  { value: "ACCOUNTANT", label: "محاسب" },
];

export function AddMemberDialog() {
  return (
    <Dialog
      title="إضافة عضو للفريق"
      trigger={(open) => (
        <button onClick={open} className={btn()}>
          <UserPlus className="size-4" /> إضافة عضو
        </button>
      )}
    >
      {(close) => (
        <ActionForm action={addMember} resetOnSuccess className="space-y-4">
          <Field label="الاسم الكامل">
            <Input name="name" required minLength={3} maxLength={80} placeholder="مثال: مصطفى الكناني" autoFocus />
          </Field>
          <Field label="رقم الهاتف (عراقي)" hint="يسجّل الدخول بهذا الرقم برمز تحقق يصله برسالة.">
            <Input name="phone" required inputMode="tel" dir="ltr" className="num text-end" placeholder="0770 123 4567" />
          </Field>
          <Field label="الدور" hint="الوكيل يرى طلباته ومعايناته فقط. المحاسب يرى المالية دون العملاء المحتملين.">
            <Select name="role" defaultValue="AGENT" options={roles} />
          </Field>
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <button type="button" onClick={close} className={btn("ghost")}>إغلاق</button>
            <SubmitButton pendingLabel="جارٍ الإضافة...">إضافة للفريق</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Dialog>
  );
}

/** Saves on change: one less click for a frequent admin action. */
export function RoleSelect({ id, role, name }: { id: string; role: string; name: string }) {
  return (
    <form action={changeRole}>
      <input type="hidden" name="id" value={id} />
      <div className="w-36">
      <Select
        name="role"
        defaultValue={role}
        options={roles}
        aria-label={`دور ${name}`}
        className="py-1.5 text-caption"
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
      />
      </div>
    </form>
  );
}
