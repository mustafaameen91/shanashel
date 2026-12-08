"use client";
import { useFormStatus } from "react-dom";
import { Download, LoaderCircle, RefreshCw } from "lucide-react";
import { ActionForm } from "@/components/client";
import { Select, btn } from "@/components/ui";
import { backfillMeta, saveMetaForm, syncMetaForms } from "./actions";

function Pending({ children, confirm, variant = "secondary", disabled }: { children: React.ReactNode; confirm?: string; variant?: "primary" | "secondary"; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className={btn(variant)}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {pending && <LoaderCircle className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

export function SyncButton({ disabled }: { disabled?: boolean }) {
  return (
    <ActionForm action={syncMetaForms}>
      <Pending disabled={disabled}><RefreshCw className="size-4" /> مزامنة النماذج</Pending>
    </ActionForm>
  );
}

export function BackfillButton({ disabled, variant = "secondary" }: { disabled?: boolean; variant?: "primary" | "secondary" }) {
  return (
    <ActionForm action={backfillMeta}>
      <Pending disabled={disabled} variant={variant} confirm="سيتم جلب كل العملاء السابقين من إعلانات ميتا وإضافة غير الموجودين منهم، بلا مهلة رد وبلا إشعارات. متابعة؟">
        <Download className="size-4" /> استيراد من ميتا
      </Pending>
    </ActionForm>
  );
}

/** One form's mapping: changing either select saves at once. */
export function FormMapping({
  id, assignedToId, projectId, agents, projects, defaultLabel,
}: {
  id: string;
  assignedToId: string | null;
  projectId: string | null;
  agents: { value: string; label: string }[];
  projects: { value: string; label: string }[];
  defaultLabel: string;
}) {
  const submit = (e: React.ChangeEvent<HTMLSelectElement>) => e.currentTarget.form?.requestSubmit();
  return (
    <ActionForm action={saveMetaForm} className="flex flex-wrap items-start gap-2">
      <input type="hidden" name="id" value={id} />
      <Select name="assignedToId" defaultValue={assignedToId ?? ""} onChange={submit} options={agents} placeholder="توزيع تلقائي" aria-label="الموظف" className="w-48 py-1.5" />
      <Select name="projectId" defaultValue={projectId ?? ""} onChange={submit} options={projects} placeholder={defaultLabel} aria-label="المشروع" className="w-56 py-1.5" />
    </ActionForm>
  );
}
