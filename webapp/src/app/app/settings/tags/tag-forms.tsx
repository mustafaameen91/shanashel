"use client";
import { Pencil } from "lucide-react";
import { ActionForm, Dialog, SubmitButton } from "@/components/client";
import { Field, Input, btn, cx } from "@/components/ui";
import { stageTone, stageToneKeys } from "@/lib/labels";
import { createTag, updateTag } from "./actions";

const toneName: Record<string, string> = { slate: "رمادي", petrol: "بترولي", deep: "بترولي داكن", gain: "أخضر", flag: "أحمر", ink: "حبري" };

function ColourPicker({ value }: { value: string }) {
  return (
    <fieldset className="flex flex-wrap gap-2">
      <legend className="mb-1.5 text-caption font-medium text-ink">اللون</legend>
      {stageToneKeys.map((k) => (
        <label key={k} className={cx("flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-caption ring-1 ring-transparent has-checked:ring-ink/40 has-focus-visible:ring-petrol", stageTone[k].chip)}>
          <input type="radio" name="color" value={k} defaultChecked={k === value} className="sr-only" />
          <span className={cx("size-2 rounded-full", stageTone[k].dot)} /> {toneName[k] ?? k}
        </label>
      ))}
    </fieldset>
  );
}

export function NewTagForm() {
  return (
    <ActionForm action={createTag} resetOnSuccess className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="اسم الوسم" className="w-full max-w-xs">
          <Input name="name" required maxLength={40} placeholder="مثال: مستثمر" />
        </Field>
        <SubmitButton>إضافة الوسم</SubmitButton>
      </div>
      <ColourPicker value="petrol" />
    </ActionForm>
  );
}

export function EditTagDialog({ tag }: { tag: { id: string; name: string; color: string } }) {
  return (
    <Dialog
      title="تعديل الوسم"
      trigger={(open) => (
        <button type="button" onClick={open} className={btn("ghost", "sm")}>
          <Pencil className="size-3.5" /> تعديل
        </button>
      )}
    >
      {(close) => (
        <ActionForm action={updateTag} onSuccess={close} className="space-y-4">
          <input type="hidden" name="tagId" value={tag.id} />
          <Field label="اسم الوسم">
            <Input name="name" required maxLength={40} defaultValue={tag.name} />
          </Field>
          <ColourPicker value={tag.color} />
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <button type="button" onClick={close} className={btn("ghost")}>إلغاء</button>
            <SubmitButton>حفظ الوسم</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Dialog>
  );
}
