"use client";
// A moderation action that needs a written reason: opens a dialog with a note field.
import { ActionForm, Dialog, SubmitButton, type ActionResult } from "@/components/client";
import { btn, Field, Textarea, type BtnVariant } from "@/components/ui";

export function NoteAction({
  action,
  fields,
  label,
  title,
  description,
  submitLabel,
  variant = "secondary",
  noteLabel = "الملاحظة",
  placeholder,
  required = true,
  defaultNote,
}: {
  action: (prev: ActionResult, form: FormData) => Promise<ActionResult>;
  fields: Record<string, string>;
  label: string;
  title: string;
  description?: string;
  submitLabel: string;
  variant?: BtnVariant;
  noteLabel?: string;
  placeholder?: string;
  required?: boolean;
  defaultNote?: string;
}) {
  return (
    <Dialog
      title={title}
      trigger={(open) => (
        <button type="button" onClick={open} className={btn(variant, "sm")}>
          {label}
        </button>
      )}
    >
      {(close) => (
        <ActionForm action={action} onSuccess={close}>
          {Object.entries(fields).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          {description && <p className="mb-4 text-body text-slate">{description}</p>}
          <Field label={noteLabel} hint={required ? "تظهر هذه الملاحظة لصاحب العلاقة." : undefined}>
            <Textarea name="note" rows={4} required={required} minLength={required ? 3 : undefined} placeholder={placeholder} defaultValue={defaultNote} />
          </Field>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={close} className={btn("ghost")}>
              إلغاء
            </button>
            <SubmitButton variant={variant === "danger" ? "danger" : "primary"}>{submitLabel}</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Dialog>
  );
}
