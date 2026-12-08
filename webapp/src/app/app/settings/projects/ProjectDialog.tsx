"use client";
import { Pencil, Plus } from "lucide-react";
import { ActionForm, Dialog, SubmitButton } from "@/components/client";
import { Field, Input, Select, btn } from "@/components/ui";
import { saveSettingsProject } from "./actions";

export function ProjectDialog({
  project,
  developers,
}: {
  project?: { id: string; nameAr: string; developerId: string; districtAr: string };
  developers: { value: string; label: string }[];
}) {
  return (
    <Dialog
      title={project ? "تعديل المشروع" : "مشروع جديد"}
      trigger={(open) =>
        project ? (
          <button type="button" onClick={open} className={btn("ghost", "sm")} aria-label={`تعديل ${project.nameAr}`} title="تعديل">
            <Pencil className="size-4" />
          </button>
        ) : (
          <button type="button" onClick={open} className={btn("primary")}>
            <Plus className="size-4" /> مشروع جديد
          </button>
        )
      }
    >
      {(close) => (
        <ActionForm action={saveSettingsProject} onSuccess={close} className="space-y-4">
          {project && <input type="hidden" name="id" value={project.id} />}
          <Field label="اسم المشروع">
            <Input name="nameAr" defaultValue={project?.nameAr} required maxLength={120} autoFocus />
          </Field>
          <Field label="المطوّر">
            <Select name="developerId" defaultValue={project?.developerId ?? (developers.length === 1 ? developers[0].value : "")} options={developers} placeholder="اختر المطوّر" required />
          </Field>
          <Field label="المنطقة" hint="اختياري، مثل: المنصور، زيونة">
            <Input name="districtAr" defaultValue={project?.districtAr} maxLength={120} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={close} className={btn("ghost")}>إلغاء</button>
            <SubmitButton>{project ? "حفظ المشروع" : "إضافة المشروع"}</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Dialog>
  );
}
