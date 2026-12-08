"use client";
// One-file upload bound to a server action: picking a file submits it right away
// (one file per request keeps us under the server-action body limit).
import { useRef } from "react";
import { useFormStatus } from "react-dom";
import { LoaderCircle, Upload } from "lucide-react";
import { ActionForm, type ActionResult } from "@/components/client";
import { Select, btn, cx } from "@/components/ui";

function Picker({ label, accept }: { label: string; accept: string }) {
  const { pending } = useFormStatus();
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={ref} type="file" name="file" accept={accept} className="sr-only" tabIndex={-1} onChange={(e) => e.currentTarget.files?.length && e.currentTarget.form?.requestSubmit()} />
      <button type="button" disabled={pending} onClick={() => ref.current?.click()} className={btn("secondary")}>
        {pending ? <LoaderCircle className="size-4 animate-spin" /> : <Upload className="size-4" />}
        {pending ? "جارٍ الرفع..." : label}
      </button>
    </>
  );
}

export function UploadField({
  action,
  label,
  accept = "image/jpeg,image/png,image/webp,image/heic,image/heif",
  fields,
  types,
  className,
}: {
  action: (prev: ActionResult, form: FormData) => Promise<ActionResult>;
  label: string;
  accept?: string;
  fields?: Record<string, string>;
  /** Optional type picker sent as "type" (e.g. document kinds). */
  types?: { value: string; label: string }[];
  className?: string;
}) {
  return (
    <ActionForm action={action} resetOnSuccess className={className}>
      {fields && Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div className={cx("flex flex-wrap items-center gap-2")}>
        {types && (
          <div className="w-48">
            <Select name="type" defaultValue={types[0]?.value} options={types} aria-label="نوع المستند" />
          </div>
        )}
        <Picker label={label} accept={accept} />
      </div>
    </ActionForm>
  );
}
