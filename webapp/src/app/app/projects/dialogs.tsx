"use client";
import { useState, useTransition } from "react";
import { Pencil, Plus } from "lucide-react";
import { ActionForm, Dialog, SubmitButton } from "@/components/client";
import { Field, Input, Select, Textarea, btn, cx, inputClass } from "@/components/ui";
import { fmtNum } from "@/lib/money";
import { projectStatusLabel } from "./labels";
import { saveBuilding, savePlan, saveProject, saveUnit, setUnitStatus } from "./actions";

const editableStatus = [{ value: "AVAILABLE", label: "متاحة" }, { value: "RESERVED", label: "محجوزة" }];
const numCls = "num text-start";

function EditTrigger({ open, label, labelled }: { open: () => void; label: string; labelled?: string }) {
  return labelled ? (
    <button type="button" onClick={open} className={btn("secondary")}><Pencil className="size-4" /> {labelled}</button>
  ) : (
    <button type="button" onClick={open} className={btn("ghost", "sm")} aria-label={label} title="تعديل"><Pencil className="size-4" /></button>
  );
}

function Actions({ close, label }: { close: () => void; label: string }) {
  return (
    <div className="flex justify-end gap-2 pt-1">
      <button type="button" onClick={close} className={btn("ghost")}>إلغاء</button>
      <SubmitButton pendingLabel="جارٍ الحفظ...">{label}</SubmitButton>
    </div>
  );
}

// ── Project ─────────────────────────────────────────────────────────────────

type ProjectValues = {
  id: string; developerId: string; nameAr: string; districtAr: string; defaultCommissionPct: number;
  isActive: boolean; status: string; imageUrl: string | null;
};

export function ProjectDialog({ developers, districts, project, labelled }: { developers: { id: string; name: string }[]; districts: string[]; project?: ProjectValues; labelled?: boolean }) {
  const districtOpts = [...new Set([...(project ? [project.districtAr] : []), ...districts])].map((d) => ({ value: d, label: d }));
  const [removeImage, setRemoveImage] = useState(false);
  return (
    <Dialog
      title={project ? `تعديل ${project.nameAr}` : "مشروع جديد"}
      wide
      trigger={(open) =>
        project ? (
          <EditTrigger open={open} label={`تعديل ${project.nameAr}`} labelled={labelled ? "تعديل المشروع" : undefined} />
        ) : (
          <button type="button" onClick={open} className={btn("primary")} disabled={developers.length === 0} title={developers.length === 0 ? "أضف مطوّراً أولاً" : undefined}>
            <Plus className="size-4" /> مشروع جديد
          </button>
        )
      }
    >
      {(close) => (
        <ActionForm action={saveProject} onSuccess={close} className="space-y-4">
          {project && <input type="hidden" name="id" value={project.id} />}
          <Field label="اسم المشروع"><Input name="nameAr" required autoFocus maxLength={120} defaultValue={project?.nameAr} placeholder="مثال: مجمع بوابة بغداد" /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="المطوّر">
              <Select name="developerId" required options={developers.map((d) => ({ value: d.id, label: d.name }))} placeholder="اختر المطوّر" defaultValue={project?.developerId ?? ""} />
            </Field>
            <Field label="المنطقة">
              <Select name="districtAr" required options={districtOpts} placeholder="اختر المنطقة" defaultValue={project?.districtAr ?? ""} />
            </Field>
            <Field label="نسبة العمولة الافتراضية" hint="تُملأ تلقائياً عند تسجيل بيع في هذا المشروع">
              <div className="relative">
                <Input name="defaultCommissionPct" type="number" step="0.01" min={0} max={20} required dir="ltr" className="num pe-7 text-start" defaultValue={project?.defaultCommissionPct ?? 2} />
                <span className="pointer-events-none absolute inset-y-0 start-3 grid place-items-center text-caption text-slate">%</span>
              </div>
            </Field>
            <Field label="حالة البناء">
              <Select name="status" options={Object.entries(projectStatusLabel).map(([value, label]) => ({ value, label }))} defaultValue={project?.status ?? "READY"} />
            </Field>
            {project && (
              <Field label="التسويق">
                <Select name="isActive" options={[{ value: "1", label: "نشط" }, { value: "0", label: "متوقف" }]} defaultValue={project.isActive ? "1" : "0"} />
              </Field>
            )}
          </div>
          <div>
            <span className="mb-1.5 block text-caption font-medium text-ink">صورة المشروع</span>
            {project?.imageUrl && !removeImage && (
              <div className="mb-2 flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={project.imageUrl} alt="" className="h-16 w-24 rounded-s object-cover ring-1 ring-line" />
                <button type="button" onClick={() => setRemoveImage(true)} className="text-caption text-flag hover:underline">حذف الصورة</button>
              </div>
            )}
            {removeImage && <input type="hidden" name="removeImage" value="1" />}
            <input type="file" name="image" accept="image/*" className="block w-full text-caption text-slate file:me-3 file:rounded-s file:border file:border-line file:bg-surface file:px-3 file:py-1.5 file:text-caption file:text-ink" />
          </div>
          <Actions close={close} label={project ? "حفظ المشروع" : "إضافة المشروع"} />
        </ActionForm>
      )}
    </Dialog>
  );
}

// ── Building ────────────────────────────────────────────────────────────────

export function BuildingDialog({ projectId, building }: { projectId: string; building?: { id: string; nameAr: string; floors: number | null; sortOrder: number } }) {
  return (
    <Dialog
      title={building ? `تعديل ${building.nameAr}` : "إضافة مبنى"}
      trigger={(open) => (building ? <EditTrigger open={open} label={`تعديل ${building.nameAr}`} /> : <button type="button" onClick={open} className={btn("secondary")}><Plus className="size-4" /> مبنى</button>)}
    >
      {(close) => (
        <ActionForm action={saveBuilding} onSuccess={close} className="space-y-4">
          <input type="hidden" name="projectId" value={projectId} />
          {building && <input type="hidden" name="id" value={building.id} />}
          <Field label="اسم المبنى"><Input name="nameAr" required autoFocus maxLength={80} defaultValue={building?.nameAr} placeholder="مثال: البرج A" /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="عدد الطوابق" hint="اختياري"><Input name="floors" type="number" min={0} max={200} dir="ltr" className={numCls} defaultValue={building?.floors ?? ""} /></Field>
            <Field label="الترتيب"><Input name="sortOrder" type="number" min={0} max={999} dir="ltr" className={numCls} defaultValue={building?.sortOrder ?? 0} /></Field>
          </div>
          <Actions close={close} label={building ? "حفظ المبنى" : "إضافة المبنى"} />
        </ActionForm>
      )}
    </Dialog>
  );
}

// ── Payment plan ────────────────────────────────────────────────────────────

export function PlanDialog({ projectId, plan }: { projectId: string; plan?: { id: string; nameAr: string; downPaymentPct: number; months: number; noteAr: string | null } }) {
  return (
    <Dialog
      title={plan ? `تعديل ${plan.nameAr}` : "إضافة خطة دفع"}
      trigger={(open) => (plan ? <EditTrigger open={open} label={`تعديل ${plan.nameAr}`} /> : <button type="button" onClick={open} className={btn("secondary")}><Plus className="size-4" /> خطة دفع</button>)}
    >
      {(close) => (
        <ActionForm action={savePlan} onSuccess={close} className="space-y-4">
          <input type="hidden" name="projectId" value={projectId} />
          {plan && <input type="hidden" name="id" value={plan.id} />}
          <Field label="اسم الخطة"><Input name="nameAr" required autoFocus maxLength={80} defaultValue={plan?.nameAr} placeholder="مثال: أقساط 5 سنوات" /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="المقدمة (%)"><Input name="downPaymentPct" type="number" min={0} max={100} required dir="ltr" className={numCls} defaultValue={plan?.downPaymentPct ?? 20} /></Field>
            <Field label="عدد الأشهر"><Input name="months" type="number" min={1} max={600} required dir="ltr" className={numCls} defaultValue={plan?.months ?? 60} /></Field>
          </div>
          <Field label="ملاحظة" hint="اختياري"><Textarea name="noteAr" rows={2} maxLength={500} defaultValue={plan?.noteAr ?? ""} placeholder="مثال: دفعة عند الاستلام 10%" /></Field>
          <Actions close={close} label={plan ? "حفظ الخطة" : "إضافة الخطة"} />
        </ActionForm>
      )}
    </Dialog>
  );
}

// ── Unit ────────────────────────────────────────────────────────────────────

export type UnitValues = {
  id: string; code: string; buildingId: string | null; paymentPlanId: string | null; floor: number; propertyTypeAr: string | null;
  areaSize: number; bedrooms: number; bathrooms: number; price: number; priceCurrency: "IQD" | "USD"; status: string;
};
type Opt = { id: string; name: string };

export function UnitDialog({ projectId, buildings, plans, unit }: { projectId: string; buildings: Opt[]; plans: Opt[]; unit?: UnitValues }) {
  const [price, setPrice] = useState(unit ? String(unit.price) : "");
  return (
    <Dialog
      title={unit ? `تعديل الوحدة ${unit.code}` : "إضافة وحدة"}
      wide
      trigger={(open) => (unit ? <EditTrigger open={open} label={`تعديل الوحدة ${unit.code}`} /> : <button type="button" onClick={open} className={btn("primary")}><Plus className="size-4" /> وحدة</button>)}
    >
      {(close) => (
        <ActionForm action={saveUnit} onSuccess={close} className="space-y-4">
          <input type="hidden" name="projectId" value={projectId} />
          {unit && <input type="hidden" name="id" value={unit.id} />}
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="رمز الوحدة"><Input name="code" required autoFocus maxLength={30} dir="ltr" className={numCls} defaultValue={unit?.code} placeholder="A-112" /></Field>
            <Field label="المبنى"><Select name="buildingId" options={buildings.map((b) => ({ value: b.id, label: b.name }))} placeholder="بدون مبنى" defaultValue={unit?.buildingId ?? ""} /></Field>
            <Field label="الطابق"><Input name="floor" type="number" min={-5} max={200} dir="ltr" className={numCls} defaultValue={unit?.floor ?? 0} /></Field>
            <Field label="النوع"><Input name="propertyTypeAr" maxLength={40} defaultValue={unit?.propertyTypeAr ?? "شقة"} placeholder="شقة، فيلا، محل" /></Field>
            <Field label="المساحة (م²)"><Input name="areaSize" type="number" min={1} required dir="ltr" className={numCls} defaultValue={unit?.areaSize} placeholder="160" /></Field>
            <Field label="الحالة"><Select name="status" options={editableStatus} defaultValue={unit?.status === "RESERVED" ? "RESERVED" : "AVAILABLE"} /></Field>
            <Field label="غرف النوم"><Input name="bedrooms" type="number" min={0} max={50} dir="ltr" className={numCls} defaultValue={unit?.bedrooms ?? 3} /></Field>
            <Field label="الحمامات"><Input name="bathrooms" type="number" min={0} max={50} dir="ltr" className={numCls} defaultValue={unit?.bathrooms ?? 2} /></Field>
            <Field label="خطة الدفع"><Select name="paymentPlanId" options={plans.map((p) => ({ value: p.id, label: p.name }))} placeholder="بدون خطة" defaultValue={unit?.paymentPlanId ?? ""} /></Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
            <Field label="السعر">
              <Input name="priceIqd" required inputMode="numeric" dir="ltr" className={numCls} placeholder="0" value={price === "" ? "" : fmtNum(Number(price))} onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ""))} />
            </Field>
            <Field label="العملة"><Select name="priceCurrency" options={[{ value: "IQD", label: "دينار" }, { value: "USD", label: "دولار" }]} defaultValue={unit?.priceCurrency ?? "IQD"} /></Field>
          </div>
          <p className="text-micro text-slate">تصبح الوحدة «مُباعة» تلقائياً عند تأكيد بيع عليها، وتُقفل بعدها عن التعديل والحذف.</p>
          <Actions close={close} label={unit ? "حفظ الوحدة" : "إضافة الوحدة"} />
        </ActionForm>
      )}
    </Dialog>
  );
}

const statusTone: Record<string, string> = { AVAILABLE: "!text-gain", RESERVED: "!text-petrol" };

export function UnitStatusSelect({ unitId, status }: { unitId: string; status: string }) {
  const [pending, start] = useTransition();
  const [value, setValue] = useState(status === "RESERVED" ? "RESERVED" : "AVAILABLE");
  return (
    <Select
      value={value}
      disabled={pending}
      aria-label="حالة الوحدة"
      onChange={(e) => {
        const v = e.target.value;
        setValue(v);
        start(() => setUnitStatus(unitId, v));
      }}
      className={cx(inputClass, "!w-28 py-1 pe-7 text-caption font-medium", statusTone[value])}
    >
      {editableStatus.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </Select>
  );
}
