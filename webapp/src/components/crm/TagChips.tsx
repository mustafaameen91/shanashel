"use client";
// Client tags: coloured chips with remove, plus "add" (pick an existing tag or create one by name).
import { Plus, X } from "lucide-react";
import { ActionForm, Dialog, SubmitButton } from "@/components/client";
import { Field, Input, btn, cx } from "@/components/ui";
import { stageTone } from "@/lib/labels";
import { addClientTag, removeClientTag } from "@/app/app/clients/actions";

export type TagLite = { id: string; name: string; color: string };

export function TagChip({ tag, className }: { tag: Pick<TagLite, "name" | "color">; className?: string }) {
  return (
    <span className={cx("inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-caption font-medium", stageTone[tag.color]?.chip ?? stageTone.slate.chip, className)}>
      {tag.name}
    </span>
  );
}

export function ClientTagEditor({ clientId, tags, all }: { clientId: string; tags: TagLite[]; all: TagLite[] }) {
  const free = all.filter((t) => !tags.some((x) => x.id === t.id));
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {tags.map((t) => (
        <span key={t.id} className={cx("inline-flex items-center gap-0.5 rounded-full py-0.5 ps-2 pe-1 text-caption font-medium", stageTone[t.color]?.chip ?? stageTone.slate.chip)}>
          {t.name}
          <form action={removeClientTag}>
            <input type="hidden" name="clientId" value={clientId} />
            <input type="hidden" name="tagId" value={t.id} />
            <button type="submit" className="grid size-4 place-items-center rounded-full hover:bg-ink/10" aria-label={`إزالة الوسم ${t.name}`}>
              <X className="size-3" />
            </button>
          </form>
        </span>
      ))}
      <Dialog
        title="إضافة وسم"
        trigger={(open) => (
          <button type="button" onClick={open} className={btn("ghost", "sm")}>
            <Plus className="size-3.5" /> وسم
          </button>
        )}
      >
        {(close) => (
          <div className="space-y-5">
            {free.length > 0 && (
              <div>
                <p className="mb-2 text-caption font-medium text-ink">اختر من الوسوم الموجودة</p>
                <div className="flex flex-wrap gap-2">
                  {free.map((t) => (
                    <ActionForm key={t.id} action={addClientTag} onSuccess={close}>
                      <input type="hidden" name="clientId" value={clientId} />
                      <input type="hidden" name="tagId" value={t.id} />
                      <button type="submit" className="rounded-full transition-opacity hover:opacity-80">
                        <TagChip tag={t} />
                      </button>
                    </ActionForm>
                  ))}
                </div>
              </div>
            )}
            <ActionForm action={addClientTag} onSuccess={close} className="space-y-3">
              <input type="hidden" name="clientId" value={clientId} />
              <Field label={free.length ? "أو أنشئ وسماً جديداً" : "اسم الوسم الجديد"}>
                <Input name="name" required maxLength={40} placeholder="مثال: مستثمر" />
              </Field>
              <div className="flex justify-end gap-2 border-t border-line pt-4">
                <button type="button" onClick={close} className={btn("ghost")}>إلغاء</button>
                <SubmitButton>إضافة الوسم</SubmitButton>
              </div>
            </ActionForm>
          </div>
        )}
      </Dialog>
    </div>
  );
}
