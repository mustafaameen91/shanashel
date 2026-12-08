"use client";
import { Pencil, Plus } from "lucide-react";
import { ActionForm, Dialog, SubmitButton } from "@/components/client";
import { Field, Input, Textarea, btn } from "@/components/ui";
import { createClient, updateClient } from "./actions";

type ClientValues = { id: string; name: string; phone: string; altPhone: string | null; email: string | null; address: string | null; nationalIdNo: string | null; notes: string | null };

const local = (p: string | null) => (p ? p.replace(/^\+964/, "0") : "");

function Fields({ v, close, cta }: { v?: ClientValues; close: () => void; cta: string }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {v && <input type="hidden" name="clientId" value={v.id} />}
      <Field label="الاسم" className="sm:col-span-2">
        <Input name="name" required autoFocus defaultValue={v?.name} placeholder="مثال: مصطفى كريم" />
      </Field>
      <Field label="رقم الهاتف">
        <Input name="phone" required inputMode="tel" dir="ltr" className="text-end" defaultValue={local(v?.phone ?? null)} placeholder="0770 123 4567" />
      </Field>
      <Field label="هاتف ثانٍ" hint="اختياري">
        <Input name="altPhone" inputMode="tel" dir="ltr" className="text-end" defaultValue={local(v?.altPhone ?? null)} />
      </Field>
      <Field label="البريد الإلكتروني" hint="اختياري">
        <Input name="email" type="email" dir="ltr" className="text-end" defaultValue={v?.email ?? ""} />
      </Field>
      <Field label="رقم الهوية الوطنية" hint="اختياري، يُستخدم في عقود البيع">
        <Input name="nationalIdNo" dir="ltr" className="text-end" defaultValue={v?.nationalIdNo ?? ""} />
      </Field>
      <Field label="العنوان" hint="اختياري" className="sm:col-span-2">
        <Input name="address" defaultValue={v?.address ?? ""} placeholder="مثال: بغداد، المنصور، شارع 14 رمضان" />
      </Field>
      <Field label="ملاحظات" className="sm:col-span-2">
        <Textarea name="notes" defaultValue={v?.notes ?? ""} placeholder="تفضيلات العميل، طريقة الدفع، أفضل وقت للاتصال…" />
      </Field>
      <div className="flex justify-end gap-2 border-t border-line pt-4 sm:col-span-2">
        <button type="button" onClick={close} className={btn("ghost")}>إلغاء</button>
        <SubmitButton pendingLabel="جارٍ الحفظ…">{cta}</SubmitButton>
      </div>
    </div>
  );
}

export function NewClientDialog() {
  return (
    <Dialog
      title="عميل جديد"
      wide
      trigger={(open) => (
        <button type="button" onClick={open} className={btn("primary")}>
          <Plus className="size-4" /> عميل جديد
        </button>
      )}
    >
      {(close) => (
        <ActionForm action={createClient} onSuccess={close}>
          <Fields close={close} cta="حفظ العميل" />
        </ActionForm>
      )}
    </Dialog>
  );
}

export function EditClientDialog({ client }: { client: ClientValues }) {
  return (
    <Dialog
      title="تعديل بيانات العميل"
      wide
      trigger={(open) => (
        <button type="button" onClick={open} className={btn("secondary", "sm")}>
          <Pencil className="size-3.5" /> تعديل
        </button>
      )}
    >
      {(close) => (
        <ActionForm action={updateClient} onSuccess={close}>
          <Fields v={client} close={close} cta="حفظ التعديلات" />
        </ActionForm>
      )}
    </Dialog>
  );
}
