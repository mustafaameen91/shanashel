"use client";
import { useFormStatus } from "react-dom";
import { listingStatusLabel } from "@/lib/labels";
import { cx, inputClass } from "@/components/ui";
import { MANUAL_STATUSES } from "./shared";
import { setListingStatus } from "./actions";
import { Select } from "@/components/select";

function Inner({ value }: { value: string }) {
  const { pending } = useFormStatus();
  const opts = (MANUAL_STATUSES as readonly string[]).includes(value) ? MANUAL_STATUSES : [value, ...MANUAL_STATUSES];
  return (
    <Select
      name="status"
      defaultValue={value}
      disabled={pending}
      aria-label="حالة العقار"
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
      className={cx(inputClass, "w-auto py-1 text-caption")}
    >
      {opts.map((s) => (
        <option key={s} value={s} disabled={!(MANUAL_STATUSES as readonly string[]).includes(s)}>
          {listingStatusLabel[s as keyof typeof listingStatusLabel]}
        </option>
      ))}
    </Select>
  );
}

/** Inline status change from the listings grid. */
export function StatusSelect({ id, value }: { id: string; value: string }) {
  return (
    <form action={setListingStatus} key={value}>
      <input type="hidden" name="id" value={id} />
      <Inner value={value} />
    </form>
  );
}
