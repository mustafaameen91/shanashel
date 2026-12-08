"use client";
import { useFormStatus } from "react-dom";
import { LoaderCircle, Send } from "lucide-react";
import { ActionForm } from "@/components/client";
import { Card, Field, Input, Textarea, btn } from "@/components/ui";
import { saveApplication } from "./actions";

export type ApplyValues = {
  nameAr: string; descriptionAr: string; phone: string; licenseNumber: string; addressAr: string;
  hoursAr: string; serviceAreasAr: string; websiteUrl: string;
};

function Buttons({ resubmit }: { resubmit: boolean }) {
  const { pending, data } = useFormStatus();
  const which = data?.get("intent");
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <button name="intent" value="draft" disabled={pending} className={btn("secondary")}>
        {pending && which === "draft" && <LoaderCircle className="size-4 animate-spin" />} حفظ كمسودة
      </button>
      <button name="intent" value="submit" disabled={pending} className={btn()}>
        {pending && which === "submit" ? <LoaderCircle className="size-4 animate-spin" /> : <Send className="size-4" />}
        {resubmit ? "إعادة إرسال الطلب" : "إرسال الطلب وبدء التجربة"}
      </button>
    </div>
  );
}

export function ApplyForm({ values, firstTime }: { values: ApplyValues; firstTime: boolean }) {
  const v = values;
  return (
    <ActionForm action={saveApplication} className="space-y-6">
      <Card title="بيانات الشركة">
        <div className="space-y-4">
          <Field label="اسم الشركة *">
            <Input name="nameAr" required minLength={2} maxLength={120} defaultValue={v.nameAr} />
          </Field>
          <Field label="نبذة عن الشركة" hint="تظهر للباحثين على صفحة شركتك بعد القبول.">
            <Textarea name="descriptionAr" rows={3} maxLength={2000} defaultValue={v.descriptionAr} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="هاتف الشركة">
              <Input name="phone" inputMode="tel" dir="ltr" className="num text-end" defaultValue={v.phone} placeholder="0770 123 4567" />
            </Field>
            <Field label="رقم إجازة المكتب">
              <Input name="licenseNumber" maxLength={60} dir="ltr" className="num text-end" defaultValue={v.licenseNumber} />
            </Field>
          </div>
          <Field label="العنوان">
            <Input name="addressAr" maxLength={300} defaultValue={v.addressAr} placeholder="مثال: بغداد، المنصور، شارع 14 رمضان" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="أوقات الدوام">
              <Input name="hoursAr" maxLength={120} defaultValue={v.hoursAr} placeholder="مثال: السبت إلى الخميس، 9 صباحاً إلى 6 مساءً" />
            </Field>
            <Field label="الموقع الإلكتروني">
              <Input name="websiteUrl" maxLength={200} dir="ltr" defaultValue={v.websiteUrl} placeholder="example.iq" />
            </Field>
          </div>
          <Field label="مناطق الخدمة" hint="المناطق التي تعمل فيها شركتك، مفصولة بفواصل.">
            <Input name="serviceAreasAr" maxLength={500} defaultValue={v.serviceAreasAr} placeholder="مثال: المنصور، اليرموك، حي الجامعة" />
          </Field>
        </div>
      </Card>

      {firstTime && (
        <label className="flex cursor-pointer items-start gap-3 rounded-m border border-line bg-surface p-4">
          <input type="checkbox" name="sample" defaultChecked className="mt-1 size-4 accent-petrol" />
          <span>
            <span className="block font-medium text-ink">أضف بيانات تجريبية</span>
            <span className="block text-caption text-slate">فريق وعملاء وطلبات وبيع مؤكد بأسماء تنتهي بـ«(تجريبي)» لتجرّب النظام فوراً. يمكنك حذفها لاحقاً.</span>
          </span>
        </label>
      )}

      <Buttons resubmit={!firstTime} />
    </ActionForm>
  );
}
