// Log an activity on a lead or a client, optionally as a scheduled follow-up. Server-safe.
import { ActionForm, SubmitButton } from "@/components/client";
import { Field, Input, Textarea } from "@/components/ui";
import { activityMeta } from "@/app/app/leads/_lib/ui";
import { addActivity } from "@/app/app/followups/actions";

const TYPES = ["CALL", "WHATSAPP", "VIEWING", "MEETING", "NOTE", "OTHER"] as const;

export function ActivityLogForm({ leadId, clientId }: { leadId?: string; clientId?: string }) {
  return (
    <ActionForm action={addActivity} resetOnSuccess>
      {leadId && <input type="hidden" name="leadId" value={leadId} />}
      {clientId && <input type="hidden" name="clientId" value={clientId} />}
      <fieldset className="mb-3 flex flex-wrap gap-2">
        <legend className="sr-only">نوع النشاط</legend>
        {TYPES.map((t, i) => {
          const Icon = activityMeta[t].icon;
          return (
            <label
              key={t}
              className="flex cursor-pointer items-center gap-1.5 rounded-s border border-line px-3 py-1.5 text-caption text-slate transition-colors hover:border-petrol/40 has-checked:border-petrol/50 has-checked:bg-petrol/10 has-checked:font-medium has-checked:text-petrol has-focus-visible:ring-2 has-focus-visible:ring-petrol/30"
            >
              <input type="radio" name="type" value={t} defaultChecked={i === 0} className="sr-only" />
              <Icon className="size-4" strokeWidth={1.75} /> {activityMeta[t].label}
            </label>
          );
        })}
      </fieldset>
      <Textarea name="body" required placeholder="ماذا جرى أو ماذا ستفعل؟ مثال: اتصلت بالعميل، يفضّل طابقاً منخفضاً وسيزور المكتب الخميس." aria-label="تفاصيل النشاط" />
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <details className="group">
          <summary className="cursor-pointer list-none text-caption font-medium text-petrol hover:underline">جدولة كمتابعة بموعد</summary>
          <div className="mt-2 grid grid-cols-[160px_120px] gap-2">
            <Field label="التاريخ">
              <Input type="date" name="dueDate" dir="ltr" />
            </Field>
            <Field label="الوقت">
              <Input type="time" name="dueTime" defaultValue="10:00" dir="ltr" />
            </Field>
          </div>
        </details>
        <SubmitButton pendingLabel="جارٍ الحفظ…">حفظ النشاط</SubmitButton>
      </div>
      <p className="mt-2 text-micro text-slate">أول مكالمة أو رسالة واتساب أو معاينة أو اجتماع تُسجَّل كأول رد على العميل.</p>
    </ActionForm>
  );
}
