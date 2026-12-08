"use client";
import { Select } from "@/components/ui";

/** Plan picker that saves on change (billing is manual, so this is a record, not a charge). */
export function PlanSelect({ id, plan, options, action }: { id: string; plan: string; options: { value: string; label: string }[]; action: (form: FormData) => Promise<void> }) {
  return (
    <form action={action} className="w-44">
      <input type="hidden" name="id" value={id} />
      <Select name="plan" defaultValue={plan} options={options} aria-label="الخطة" onChange={(e) => e.currentTarget.form?.requestSubmit()} />
    </form>
  );
}
