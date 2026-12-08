"use client";
import { ActionForm, SubmitButton } from "@/components/client";
import { cx, inputClass } from "@/components/ui";
import { saveTarget } from "./actions";

export function TargetInput({ userId, period, value, name }: { userId: string; period: string; value: number | null; name: string }) {
  return (
    <ActionForm action={saveTarget} className="flex items-center gap-2 [&_[role=alert]]:mt-1 [&_[role=status]]:mt-1">
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="period" value={period} />
      <input
        name="targetCount"
        type="number"
        min={0}
        max={10000}
        required
        defaultValue={value ?? ""}
        placeholder="بلا هدف"
        dir="ltr"
        aria-label={`هدف ${name}`}
        className={cx(inputClass, "num !w-24 py-1.5 text-center")}
      />
      <SubmitButton variant="secondary" size="sm">حفظ</SubmitButton>
    </ActionForm>
  );
}
