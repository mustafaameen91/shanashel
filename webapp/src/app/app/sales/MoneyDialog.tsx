"use client";
// One dialog for both money movements on a sale: paying a split, receiving from the developer.
import { useState } from "react";
import { Banknote } from "lucide-react";
import { ActionForm, Dialog, SubmitButton, type ActionResult } from "@/components/client";
import { Field, Input, Select, btn, cx } from "@/components/ui";
import { fmtNum } from "@/lib/money";
import { payMethodLabel } from "@/lib/labels";

const methods = Object.entries(payMethodLabel).map(([value, label]) => ({ value, label }));

export function MoneyDialog({
  action,
  title,
  trigger,
  hidden,
  max,
  suggested,
  defaultMethod,
  submitLabel,
  maxLabel,
  noNotes,
}: {
  action: (prev: ActionResult, form: FormData) => Promise<ActionResult>;
  title: string;
  trigger: string;
  hidden: Record<string, string>;
  max?: number;
  suggested: number;
  defaultMethod: string;
  submitLabel: string;
  maxLabel?: string;
  noNotes?: boolean;
}) {
  const [amount, setAmount] = useState(suggested > 0 ? String(Math.round(suggested)) : "");
  const n = Number(amount || 0);
  const over = max != null && n > max + 0.01;
  return (
    <Dialog
      title={title}
      trigger={(open) => (
        <button type="button" onClick={open} className={btn("secondary", "sm")}>
          <Banknote className="size-3.5" /> {trigger}
        </button>
      )}
    >
      {(close) => (
        <ActionForm action={action} onSuccess={close} className="space-y-4">
          {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <Field label="المبلغ (د.ع)" hint={max != null ? `${maxLabel ?? "المتبقي"}: ${fmtNum(max)} د.ع` : undefined}>
            <Input
              name="amount"
              inputMode="numeric"
              dir="ltr"
              required
              autoFocus
              value={amount === "" ? "" : fmtNum(n)}
              onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))}
              className={cx("num text-start", over && "border-flag focus:border-flag focus:ring-flag/15")}
            />
          </Field>
          {over && <p className="-mt-2 text-caption text-flag">المبلغ أكبر من المتبقي</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="التاريخ">
              <Input type="date" name="date" required defaultValue={new Date().toISOString().slice(0, 10)} dir="ltr" className="num text-start" />
            </Field>
            <Field label="طريقة الدفع">
              <Select name="method" options={methods} defaultValue={defaultMethod} />
            </Field>
          </div>
          {!noNotes && (
            <Field label="ملاحظة">
              <Input name="notes" placeholder="اختياري، مثل: دفعة أولى" />
            </Field>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={close} className={btn("ghost")}>إلغاء</button>
            <SubmitButton>{submitLabel}</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Dialog>
  );
}
