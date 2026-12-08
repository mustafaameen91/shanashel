"use client";
import { CalendarClock, CalendarPlus, CheckCheck } from "lucide-react";
import { ActionForm, Dialog, SubmitButton } from "@/components/client";
import { Field, Input, Select, Textarea, btn } from "@/components/ui";
import { bookViewing, completeViewing, rejectViewing, rescheduleViewing } from "./actions";

type Opt = { value: string; label: string };

export function BookViewingDialog({
  clients,
  listings,
  agents,
  defaultListingId,
  today,
}: {
  clients: Opt[];
  listings: Opt[];
  agents: Opt[] | null; // null = agent books for themself
  defaultListingId?: string;
  today: string;
}) {
  return (
    <Dialog
      title="حجز معاينة"
      trigger={(open) => (
        <button onClick={open} className={btn()}>
          <CalendarPlus className="size-4" /> حجز معاينة
        </button>
      )}
    >
      {(close) =>
        clients.length === 0 || listings.length === 0 ? (
          <p className="text-body text-slate">
            {clients.length === 0 ? "أضف عميلاً أولاً من صفحة العملاء ثم احجز له معاينة." : "لا توجد إعلانات فعّالة لحجز معاينة عليها."}
          </p>
        ) : (
          <ActionForm action={bookViewing} onSuccess={close} className="space-y-4">
            <Field label="العميل">
              <Select name="clientId" required defaultValue="" placeholder="اختر العميل" options={clients} />
            </Field>
            <Field label="العقار">
              <Select name="listingId" required defaultValue={defaultListingId ?? ""} placeholder="اختر العقار" options={listings} />
            </Field>
            {agents && (
              <Field label="الوكيل المسؤول">
                <Select name="agentId" required defaultValue={agents[0]?.value} options={agents} />
              </Field>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label="التاريخ">
                <Input type="date" name="date" required min={today} defaultValue={today} className="num" />
              </Field>
              <Field label="الوقت">
                <Input type="time" name="time" required step={900} defaultValue="16:00" className="num" />
              </Field>
            </div>
            <Field label="ملاحظة (اختياري)">
              <Textarea name="note" rows={2} maxLength={500} placeholder="مثال: العميل يفضّل الطابق الأرضي، يحضر مع زوجته" />
            </Field>
            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <button type="button" onClick={close} className={btn("ghost")}>إلغاء</button>
              <SubmitButton pendingLabel="جارٍ الحجز...">تأكيد الحجز</SubmitButton>
            </div>
          </ActionForm>
        )
      }
    </Dialog>
  );
}

export function CompleteViewingDialog({ id, clientName }: { id: string; clientName: string }) {
  return (
    <Dialog
      title="تسجيل نتيجة المعاينة"
      trigger={(open) => (
        <button onClick={open} className={btn("secondary", "sm")}>
          <CheckCheck className="size-4" /> تمّت
        </button>
      )}
    >
      {(close) => (
        <ActionForm action={completeViewing} onSuccess={close} className="space-y-4">
          <input type="hidden" name="id" value={id} />
          <Field label={`كيف كانت معاينة ${clientName}؟`} hint="تُسجَّل في سجل العميل ليراها الفريق.">
            <Textarea name="outcome" required rows={3} autoFocus placeholder="مثال: أعجبه العقار ويطلب تخفيض ١٠ ملايين، سيرد خلال يومين" />
          </Field>
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <button type="button" onClick={close} className={btn("ghost")}>رجوع</button>
            <SubmitButton pendingLabel="جارٍ الحفظ...">حفظ النتيجة</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Dialog>
  );
}

export function RescheduleViewingDialog({ id, clientName, today, date, time }: { id: string; clientName: string; today: string; date: string; time: string }) {
  return (
    <Dialog
      title="تغيير موعد المعاينة"
      trigger={(open) => (
        <button onClick={open} className={btn("ghost", "sm")}>
          <CalendarClock className="size-4" /> تغيير الموعد
        </button>
      )}
    >
      {(close) => (
        <ActionForm action={rescheduleViewing} onSuccess={close} className="space-y-4">
          <input type="hidden" name="id" value={id} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="التاريخ الجديد">
              <Input type="date" name="date" required min={today} defaultValue={date < today ? today : date} className="num" />
            </Field>
            <Field label="الوقت">
              <Input type="time" name="time" required step={900} defaultValue={time} className="num" />
            </Field>
          </div>
          <Field label={`ملاحظة إلى ${clientName}`} hint="تظهر للعميل مع الموعد الجديد.">
            <Textarea name="note" required rows={2} maxLength={500} placeholder="مثال: المالك غير متاح صباحاً، نقترح المساء" />
          </Field>
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <button type="button" onClick={close} className={btn("ghost")}>رجوع</button>
            <SubmitButton pendingLabel="جارٍ الحفظ...">حفظ الموعد الجديد</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Dialog>
  );
}

export function RejectViewingDialog({ id, clientName }: { id: string; clientName: string }) {
  return (
    <Dialog
      title="رفض طلب المعاينة"
      trigger={(open) => (
        <button onClick={open} className={btn("ghost", "sm")}>رفض</button>
      )}
    >
      {(close) => (
        <ActionForm action={rejectViewing} onSuccess={close} className="space-y-4">
          <input type="hidden" name="id" value={id} />
          <Field label={`سبب الرفض (يظهر لـ${clientName})`}>
            <Textarea name="note" required rows={3} maxLength={500} autoFocus placeholder="مثال: العقار حُجز لعميل آخر" />
          </Field>
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <button type="button" onClick={close} className={btn("ghost")}>رجوع</button>
            <SubmitButton variant="danger" pendingLabel="جارٍ الحفظ...">تأكيد الرفض</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Dialog>
  );
}
