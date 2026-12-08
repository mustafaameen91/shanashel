"use client";
// Done / undo, reschedule and delete for one activity. The server re-checks every permission.
import { CalendarClock, Check, RotateCcw, Trash2 } from "lucide-react";
import { ActionForm, ConfirmButton, Dialog, SubmitButton } from "@/components/client";
import { Field, Input, btn } from "@/components/ui";
import { deleteActivity, rescheduleActivity, toggleActivityDone } from "@/app/app/followups/actions";

const pad = (n: number) => String(n).padStart(2, "0");
const localDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

export function ActivityControls({
  id,
  dueAt,
  isDone,
  canDelete,
}: {
  id: string;
  dueAt: string | null;
  isDone: boolean;
  canDelete: boolean;
}) {
  const due = dueAt ? new Date(dueAt) : null;
  return (
    <span className="flex items-center gap-1">
      {due && (
        <form action={toggleActivityDone}>
          <input type="hidden" name="activityId" value={id} />
          <SubmitButton variant={isDone ? "ghost" : "secondary"} size="sm">
            {isDone ? <><RotateCcw className="size-3.5" /> تراجع</> : <><Check className="size-3.5" /> تمّت</>}
          </SubmitButton>
        </form>
      )}
      {due && !isDone && (
        <Dialog
          title="تغيير موعد المتابعة"
          trigger={(open) => (
            <button type="button" onClick={open} className={btn("ghost", "sm")}>
              <CalendarClock className="size-3.5" /> تأجيل
            </button>
          )}
        >
          {(close) => (
            <ActionForm action={rescheduleActivity} onSuccess={close} className="space-y-4">
              <input type="hidden" name="activityId" value={id} />
              <div className="grid grid-cols-[1fr_140px] gap-3">
                <Field label="التاريخ">
                  <Input type="date" name="dueDate" required defaultValue={localDay(due)} dir="ltr" />
                </Field>
                <Field label="الوقت">
                  <Input type="time" name="dueTime" defaultValue={localTime(due)} dir="ltr" />
                </Field>
              </div>
              <div className="flex justify-end gap-2 border-t border-line pt-4">
                <button type="button" onClick={close} className={btn("ghost")}>إلغاء</button>
                <SubmitButton>حفظ الموعد</SubmitButton>
              </div>
            </ActionForm>
          )}
        </Dialog>
      )}
      {canDelete && (
        <ConfirmButton action={deleteActivity} confirm="حذف هذا النشاط نهائياً؟" fields={{ activityId: id }} variant="ghost">
          <Trash2 className="size-3.5" />
          <span className="sr-only">حذف</span>
        </ConfirmButton>
      )}
    </span>
  );
}
