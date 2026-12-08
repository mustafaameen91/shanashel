"use client";
import { Pencil, Plus } from "lucide-react";
import { ActionForm, Dialog, SubmitButton } from "@/components/client";
import { Field, Input, Select, btn } from "@/components/ui";
import { saveDeveloper } from "./actions";

export type DeveloperValues = { id: string; name: string; phone: string | null; isActive: boolean };

export function DeveloperDialog({ developer, primary, labelled }: { developer?: DeveloperValues; primary?: boolean; labelled?: boolean }) {
  return (
    <Dialog
      title={developer ? `تعديل ${developer.name}` : "إضافة مطوّر"}
      trigger={(open) =>
        developer && labelled ? (
          <button type="button" onClick={open} className={btn("secondary")}><Pencil className="size-4" /> تعديل المطوّر</button>
        ) : developer ? (
          <button type="button" onClick={open} className={btn("ghost", "sm")} aria-label={`تعديل ${developer.name}`} title="تعديل"><Pencil className="size-4" /></button>
        ) : (
          <button type="button" onClick={open} className={btn(primary ? "primary" : "secondary")}><Plus className="size-4" /> مطوّر</button>
        )
      }
    >
      {(close) => (
        <ActionForm action={saveDeveloper} onSuccess={close} className="space-y-4">
          {developer && <input type="hidden" name="id" value={developer.id} />}
          <Field label="اسم الشركة المطوّرة"><Input name="name" required autoFocus maxLength={120} defaultValue={developer?.name} placeholder="مثال: شركة بوابة العراق للاستثمار" /></Field>
          <Field label="هاتف التواصل" hint="اختياري">
            <Input name="phone" inputMode="tel" dir="ltr" className="num text-start" defaultValue={developer?.phone?.replace(/^\+964/, "0") ?? ""} placeholder="0770 000 0000" />
          </Field>
          {developer && (
            <Field label="الحالة">
              <Select name="isActive" options={[{ value: "1", label: "نشط" }, { value: "0", label: "متوقف" }]} defaultValue={developer.isActive ? "1" : "0"} />
            </Field>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={close} className={btn("ghost")}>إلغاء</button>
            <SubmitButton>{developer ? "حفظ المطوّر" : "إضافة المطوّر"}</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Dialog>
  );
}
