"use client";
// Reusable new-lead form. Load options on the server with loadLeadFormOptions(user) and pass them in.
//   <NewLeadDialog options={opts} defaults={{ track: "RENT", stageId }} label="إضافة" size="sm" variant="ghost" />
//   <LeadForm options={opts} defaults={{ clientId, clientName, clientPhone }} onDone={close} />
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { ActionForm, Dialog, SubmitButton } from "@/components/client";
import { Field, Input, Select, Textarea, btn, type BtnVariant } from "@/components/ui";
import { fmtPhone } from "@/lib/format";
import { createLead } from "@/app/app/leads/actions";

type Opt = { value: string; label: string };
export type LeadFormOptions = {
  tracks: Opt[]; // tracks this user may create on (one for agents)
  sources: Opt[];
  projects: Opt[];
  listings: Opt[];
  /** null = the creator owns the lead (agents). */
  team: (Opt & { tracks: ("SALE" | "RENT")[] })[] | null;
  me: string;
  defaultSla: number;
};
export type LeadFormDefaults = {
  track?: "SALE" | "RENT";
  stageId?: string; // open the lead in this stage (must belong to the track)
  clientId?: string; // existing client: name/phone fields are hidden
  clientName?: string;
  clientPhone?: string;
  projectId?: string;
  listingId?: string;
  source?: string;
};

export function LeadForm({ options, defaults = {}, onDone }: { options: LeadFormOptions; defaults?: LeadFormDefaults; onDone?: () => void }) {
  const [track, setTrack] = useState<string>(defaults.track ?? options.tracks[0]?.value ?? "SALE");
  const team = options.team?.filter((u) => u.tracks.includes(track as "SALE" | "RENT")) ?? null;
  const fixedTrack = options.tracks.length < 2 || !!defaults.stageId;

  if (options.projects.length === 0) {
    return <p className="text-body text-slate">كل طلب يرتبط بمشروع. أضف مشروعاً من الإعدادات ثم عُد لإنشاء الطلب.</p>;
  }
  return (
    <ActionForm action={createLead} onSuccess={onDone} className="grid gap-4 sm:grid-cols-2">
      {defaults.stageId && <input type="hidden" name="stageId" value={defaults.stageId} />}
      {defaults.clientId ? (
        <div className="rounded-s bg-paper px-3 py-2.5 sm:col-span-2">
          <input type="hidden" name="clientId" value={defaults.clientId} />
          <p className="text-caption text-slate">العميل</p>
          <p className="font-medium text-ink">
            {defaults.clientName} <bdi className="num ms-2 text-caption text-slate">{fmtPhone(defaults.clientPhone)}</bdi>
          </p>
        </div>
      ) : (
        <>
          <Field label="اسم العميل">
            <Input name="name" required autoFocus placeholder="مثال: مصطفى كريم" />
          </Field>
          <Field label="رقم الهاتف" hint="إن كان الرقم مسجّلاً يُربط الطلب بالعميل نفسه">
            <Input name="phone" required inputMode="tel" dir="ltr" placeholder="0770 123 4567" className="text-end" />
          </Field>
        </>
      )}
      {fixedTrack ? (
        <input type="hidden" name="track" value={track} />
      ) : (
        <Field label="المسار">
          <Select name="track" options={options.tracks} value={track} onChange={(e) => setTrack(e.target.value)} />
        </Field>
      )}
      <Field label="المشروع">
        <Select name="projectId" required options={options.projects} placeholder="اختر المشروع" defaultValue={defaults.projectId ?? ""} />
      </Field>
      <Field label="المصدر">
        <Select name="source" options={options.sources} defaultValue={defaults.source ?? "PHONE"} />
      </Field>
      <Field label="قناة التواصل" hint="اختياري">
        <Select name="channel" placeholder="غير محددة" options={[{ value: "CALL", label: "اتصال" }, { value: "WHATSAPP", label: "واتساب" }, { value: "MESSAGE", label: "رسالة" }]} />
      </Field>
      <Field label="الميزانية (دينار)" hint="اختياري">
        <Input name="budget" inputMode="numeric" dir="ltr" placeholder="150,000,000" className="text-end" />
      </Field>
      <Field label={track === "RENT" ? "قيمة الصفقة (إيجار شهري)" : "قيمة الصفقة (دينار)"} hint="اختياري">
        <Input name="value" inputMode="numeric" dir="ltr" className="text-end" />
      </Field>
      <Field label="الإعلان" hint="اختياري" className="sm:col-span-2">
        <Select name="listingId" options={options.listings} placeholder="بدون إعلان محدد" defaultValue={defaults.listingId ?? ""} />
      </Field>
      <Field label="ما الذي يبحث عنه العميل؟" hint="اختياري" className="sm:col-span-2">
        <Textarea name="interest" rows={2} placeholder="مثال: شقة 3 غرف بطابق منخفض قرب المدارس" />
      </Field>
      {team && (
        <Field label="إسناد إلى" hint="التوزيع التلقائي يختار الوكيل الأقل طلبات مفتوحة">
          <Select
            name="assignTo"
            defaultValue="auto"
            options={[{ value: "auto", label: "التالي في الدور (تلقائي)" }, { value: "me", label: `أنا (${options.me})` }, ...team]}
          />
        </Field>
      )}
      <Field label="مهلة الرد (دقيقة)" hint={`فارغ = الافتراضي (${options.defaultSla} دقيقة)، 0 = بلا مؤقت`}>
        <Input name="slaMinutes" inputMode="numeric" dir="ltr" className="text-end" placeholder={String(options.defaultSla)} />
      </Field>
      <div className="flex justify-end gap-2 border-t border-line pt-4 sm:col-span-2">
        {onDone && (
          <button type="button" onClick={onDone} className={btn("ghost")}>
            إلغاء
          </button>
        )}
        <SubmitButton pendingLabel="جارٍ الحفظ…">حفظ الطلب</SubmitButton>
      </div>
    </ActionForm>
  );
}

function Opener({ open, auto, label, variant, size }: { open: () => void; auto: boolean; label: string; variant: BtnVariant; size: "sm" | "md" }) {
  useEffect(() => {
    if (auto) open();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <button type="button" onClick={open} className={btn(variant, size)}>
      <Plus className="size-4" /> {label}
    </button>
  );
}

/** Button + dialog around <LeadForm>. `auto` opens it on mount (e.g. ?new=1) and cleans the URL after saving. */
export function NewLeadDialog({
  options,
  defaults,
  auto = false,
  label = "طلب جديد",
  variant = "primary",
  size = "md",
}: {
  options: LeadFormOptions;
  defaults?: LeadFormDefaults;
  auto?: boolean;
  label?: string;
  variant?: BtnVariant;
  size?: "sm" | "md";
}) {
  const router = useRouter();
  const path = usePathname();
  return (
    <Dialog title="طلب جديد" wide trigger={(open) => <Opener open={open} auto={auto} label={label} variant={variant} size={size} />}>
      {(close) => (
        <LeadForm
          options={options}
          defaults={defaults}
          onDone={() => {
            close();
            if (auto) router.replace(path);
          }}
        />
      )}
    </Dialog>
  );
}
