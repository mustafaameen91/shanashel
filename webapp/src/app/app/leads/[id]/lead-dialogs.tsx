"use client";
import { Pencil, XCircle } from "lucide-react";
import { ActionForm, Dialog, SubmitButton } from "@/components/client";
import { Field, Input, Select, Textarea, btn } from "@/components/ui";
import { markLost, updateLead } from "../actions";

type Opt = { value: string; label: string };
export type EditableLead = {
  id: string;
  track: "SALE" | "RENT";
  source: string;
  channel: string | null;
  purpose: string;
  interest: string | null;
  budget: string;
  value: string;
  projectId: string;
  listingId: string;
  slaMinutes: string;
};

export function EditLeadDialog({
  lead,
  sources,
  projects,
  listings,
  canTrack,
}: {
  lead: EditableLead;
  sources: Opt[];
  projects: Opt[];
  listings: Opt[];
  canTrack: boolean;
}) {
  return (
    <Dialog
      title="تعديل الطلب"
      wide
      trigger={(open) => (
        <button type="button" onClick={open} className={btn("secondary")}>
          <Pencil className="size-4" /> تعديل
        </button>
      )}
    >
      {(close) => (
        <ActionForm action={updateLead} onSuccess={close} className="grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="leadId" value={lead.id} />
          {canTrack ? (
            <Field label="المسار" hint="تغيير المسار ينقل الطلب إلى أول مرحلة في المسار الجديد">
              <Select name="track" defaultValue={lead.track} options={[{ value: "SALE", label: "بيع" }, { value: "RENT", label: "إيجار" }]} />
            </Field>
          ) : null}
          <Field label="المشروع">
            <Select name="projectId" required defaultValue={lead.projectId} placeholder="اختر المشروع" options={projects} />
          </Field>
          <Field label="المصدر">
            <Select name="source" defaultValue={lead.source} options={sources} />
          </Field>
          <Field label="قناة التواصل">
            <Select name="channel" defaultValue={lead.channel ?? ""} placeholder="غير محددة" options={[{ value: "CALL", label: "اتصال" }, { value: "WHATSAPP", label: "واتساب" }, { value: "MESSAGE", label: "رسالة" }]} />
          </Field>
          <Field label="الغرض">
            <Select name="purpose" defaultValue={lead.purpose} options={[{ value: "SALE", label: "شراء" }, { value: "RENT", label: "إيجار" }]} />
          </Field>
          <Field label="الميزانية (دينار)">
            <Input name="budget" inputMode="numeric" dir="ltr" className="text-end" defaultValue={lead.budget} />
          </Field>
          <Field label={lead.track === "RENT" ? "قيمة الصفقة (إيجار شهري)" : "قيمة الصفقة (دينار)"}>
            <Input name="value" inputMode="numeric" dir="ltr" className="text-end" defaultValue={lead.value} />
          </Field>
          <Field label="مهلة الرد (دقيقة)" hint="فارغ = افتراضي الشركة، 0 = بلا مؤقت">
            <Input name="slaMinutes" inputMode="numeric" dir="ltr" className="text-end" defaultValue={lead.slaMinutes} />
          </Field>
          <Field label="الإعلان" className="sm:col-span-2">
            <Select name="listingId" defaultValue={lead.listingId} placeholder="بدون إعلان محدد" options={listings} />
          </Field>
          <Field label="ما الذي يبحث عنه العميل؟" className="sm:col-span-2">
            <Textarea name="interest" rows={2} defaultValue={lead.interest ?? ""} />
          </Field>
          <div className="flex justify-end gap-2 border-t border-line pt-4 sm:col-span-2">
            <button type="button" onClick={close} className={btn("ghost")}>إلغاء</button>
            <SubmitButton pendingLabel="جارٍ الحفظ…">حفظ التعديلات</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Dialog>
  );
}

export function LostDialog({ leadId }: { leadId: string }) {
  return (
    <Dialog
      title="تسجيل الطلب كخسارة"
      trigger={(open) => (
        <button type="button" onClick={open} className={btn("danger")}>
          <XCircle className="size-4" /> خسارة
        </button>
      )}
    >
      {(close) => (
        <ActionForm action={markLost} onSuccess={close} className="space-y-4">
          <input type="hidden" name="leadId" value={leadId} />
          <Field label="سبب الخسارة" hint="يظهر في التقارير ويساعد الفريق على التحسين">
            <Input name="reason" required autoFocus maxLength={190} placeholder="مثال: اشترى من مكتب آخر، الميزانية غير كافية" />
          </Field>
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <button type="button" onClick={close} className={btn("ghost")}>إلغاء</button>
            <SubmitButton variant="danger">تسجيل الخسارة</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Dialog>
  );
}
