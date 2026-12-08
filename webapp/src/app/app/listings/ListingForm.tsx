import type { Listing } from "@prisma/client";
import { ImagePlus, Lock } from "lucide-react";
import { prisma } from "@/lib/db";
import { listingStatusLabel, purposeLabel } from "@/lib/labels";
import { ActionForm, SubmitButton, type ActionResult } from "@/components/client";
import { Card, Field, Input, Select, Textarea, cx } from "@/components/ui";
import { MANUAL_STATUSES, mandateLabel } from "./shared";

type Props = {
  action: (prev: ActionResult, form: FormData) => Promise<ActionResult>;
  listing?: Listing;
  featureIds?: string[];
  submitLabel: string;
};

export async function ListingForm({ action, listing, featureIds = [], submitLabel }: Props) {
  const [types, districts, features] = await Promise.all([
    prisma.propertyType.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    prisma.district.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    prisma.feature.findMany({ where: { OR: [{ isActive: true }, { id: { in: featureIds } }] }, orderBy: [{ sortOrder: "asc" }, { labelAr: "asc" }] }),
  ]);
  const l = listing;
  // Keep a legacy value selectable even if it was deactivated from the catalogue.
  const typeOpts = types.map((t) => ({ value: t.labelAr, label: t.labelAr }));
  if (l && !typeOpts.some((o) => o.value === l.propertyTypeAr)) typeOpts.push({ value: l.propertyTypeAr, label: l.propertyTypeAr });
  const districtOpts = districts.map((d) => ({ value: d.nameAr, label: d.nameAr }));
  if (l && !districtOpts.some((o) => o.value === l.districtAr)) districtOpts.push({ value: l.districtAr, label: l.districtAr });
  const statusOpts = MANUAL_STATUSES.map((value) => ({ value, label: listingStatusLabel[value] }));
  const statusValue = l && (MANUAL_STATUSES as readonly string[]).includes(l.status) ? l.status : l?.status === "EXPIRED" ? "AVAILABLE" : l ? "DRAFT" : "AVAILABLE";

  return (
    <ActionForm action={action} className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
      {l && <input type="hidden" name="id" value={l.id} />}

      <div className="space-y-6">
        <Card title="تفاصيل الإعلان">
          <div className="space-y-4">
            <Field label="عنوان الإعلان" hint="يظهر للباحثين في شناشيل. مثال: شقة مطلة على دجلة بثلاث غرف">
              <Input name="titleAr" required minLength={5} maxLength={120} defaultValue={l?.titleAr} />
            </Field>
            <Field label="الوصف" hint="اذكر التشطيب، نوع السند، القرب من الخدمات، وحالة التسليم.">
              <Textarea name="descriptionAr" required rows={5} defaultValue={l?.descriptionAr} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="نوع العقار">
                <Select name="propertyTypeAr" required defaultValue={l?.propertyTypeAr ?? ""} placeholder="اختر النوع" options={typeOpts} />
              </Field>
              <Field label="المنطقة">
                <Select name="districtAr" required defaultValue={l?.districtAr ?? ""} placeholder="اختر المنطقة" options={districtOpts} />
              </Field>
              <Field label="المدينة">
                <Input name="cityAr" required minLength={2} maxLength={60} defaultValue={l?.cityAr ?? "بغداد"} />
              </Field>
              <Field label="العنوان التفصيلي" hint="أقرب نقطة دالة أو اسم الشارع.">
                <Input name="address" maxLength={300} defaultValue={l?.address ?? ""} placeholder="مثال: قرب جامع الرحمن، شارع 14 رمضان" />
              </Field>
            </div>
          </div>
        </Card>

        <Card title="السعر والمواصفات">
          <div className="space-y-4">
            <fieldset>
              <legend className="mb-1.5 text-caption font-medium text-ink">الغرض</legend>
              <div className="flex gap-2">
                {Object.entries(purposeLabel).map(([value, label]) => (
                  <label key={value} className="flex cursor-pointer items-center gap-2 rounded-s border border-line px-4 py-2 text-body has-[:checked]:border-petrol has-[:checked]:bg-petrol/5 has-[:checked]:text-petrol">
                    <input type="radio" name="purpose" value={value} defaultChecked={(l?.purpose ?? "SALE") === value} className="accent-petrol" />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
              <Field label="السعر" hint="للإيجار: المبلغ الشهري.">
                <Input name="priceAmount" required inputMode="numeric" dir="ltr" className="num text-end" defaultValue={l ? String(l.priceAmount) : ""} placeholder="250000000" />
              </Field>
              <Field label="العملة">
                <Select name="priceCurrency" defaultValue={l?.priceCurrency ?? "IQD"} options={[{ value: "IQD", label: "دينار عراقي" }, { value: "USD", label: "دولار أمريكي" }]} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="غرف النوم">
                <Input name="bedrooms" type="number" min={0} max={50} required defaultValue={l?.bedrooms ?? 3} className="num" />
              </Field>
              <Field label="الحمامات">
                <Input name="bathrooms" type="number" min={0} max={50} required defaultValue={l?.bathrooms ?? 2} className="num" />
              </Field>
              <Field label="المساحة (م²)">
                <Input name="areaSize" type="number" min={10} required defaultValue={l?.areaSize} className="num" placeholder="200" />
              </Field>
            </div>
          </div>
        </Card>

        <Card title="المزايا">
          {features.length === 0 ? (
            <p className="text-caption text-slate">لم تُضف إدارة المنصة قائمة المزايا بعد.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {features.map((f) => (
                <label key={f.id} className="flex cursor-pointer items-center gap-2 rounded-s border border-line px-3 py-1.5 text-body has-[:checked]:border-petrol has-[:checked]:bg-petrol/5 has-[:checked]:text-petrol">
                  <input type="checkbox" name="features" value={f.id} defaultChecked={featureIds.includes(f.id)} className="accent-petrol" />
                  {f.labelAr}
                </label>
              ))}
            </div>
          )}
        </Card>

        <Card title={<span className="flex items-center gap-2"><Lock className="size-4 text-slate" /> بيانات المالك (لا تظهر للعامة)</span>}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="اسم المالك">
              <Input name="ownerName" maxLength={80} defaultValue={l?.ownerName ?? ""} />
            </Field>
            <Field label="هاتف المالك" hint="يراه فريق شركتك فقط.">
              <Input name="ownerPhone" inputMode="tel" dir="ltr" className="num text-end" defaultValue={l?.ownerPhone?.replace(/^\+964/, "0") ?? ""} placeholder="0770 123 4567" />
            </Field>
            <Field label="نوع التفويض">
              <Select name="mandateType" defaultValue={l?.mandateType ?? ""} placeholder="غير محدد" options={Object.entries(mandateLabel).map(([value, label]) => ({ value, label }))} />
            </Field>
            <Field label="نسبة عمولة الشركة (%)">
              <Input name="commissionPct" type="number" min={0} max={100} step="0.25" dir="ltr" className="num text-end" defaultValue={l?.commissionPct != null ? String(l.commissionPct) : ""} placeholder="2" />
            </Field>
            <Field label="رقم سند الملكية" className="sm:col-span-2">
              <Input name="titleDeedNo" maxLength={80} defaultValue={l?.titleDeedNo ?? ""} placeholder="مثال: طابو 1182/44" />
            </Field>
          </div>
        </Card>
      </div>

      <div className="space-y-6 lg:sticky lg:top-6">
        {!l && (
          <Card>
            <p className="flex gap-2 text-caption text-slate">
              <ImagePlus className="size-4 shrink-0 text-petrol" /> بعد حفظ الإعلان تنتقل إلى صفحته لإضافة صور العقار.
            </p>
          </Card>
        )}

        <Card title="الحالة والنشر">
          <Field label="حالة العقار">
            <Select name="status" defaultValue={statusValue} options={statusOpts} />
          </Field>
          <p className={cx("mt-4 rounded-s bg-petrol/5 px-3 py-2.5 text-caption text-petrolDeep")}>
            يُراجع فريق شناشيل الإعلان الجديد وأي تغيير على العنوان أو الوصف أو السعر أو النوع أو الموقع أو الصور قبل ظهوره للباحثين.
          </p>
          <SubmitButton className="mt-4 w-full" pendingLabel="جارٍ الحفظ...">{submitLabel}</SubmitButton>
        </Card>
      </div>
    </ActionForm>
  );
}
