"use client";
import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, FileText, Pencil } from "lucide-react";
import { ActionForm, Dialog, SubmitButton } from "@/components/client";
import { Field, Input, Select, Textarea, btn, cx } from "@/components/ui";
import { fmtNum } from "@/lib/money";
import { payMethodLabel } from "@/lib/labels";
import { saveCashEntry } from "./actions";

const methods = Object.entries(payMethodLabel).map(([value, label]) => ({ value, label }));
type Opt = { id: string; name: string };

export type EntryValues = {
  id: string;
  categoryId: string;
  date: string;
  currency: "IQD" | "USD";
  amount: number; // in the entered currency
  fxRate: number;
  counterpartyUserId: string | null;
  counterpartyName: string | null;
  projectId: string | null;
  method: string;
  description: string | null;
  receiptUrl: string | null;
};

export type EntryOptions = {
  categories: Opt[]; // active categories of this direction
  team: Opt[];
  projects: Opt[];
  latestRate: number | null;
};

export function EntryDialog({
  direction,
  options,
  entry,
  primary,
}: {
  direction: "IN" | "OUT";
  options: EntryOptions;
  entry?: EntryValues;
  primary?: boolean;
}) {
  const inbound = direction === "IN";
  const Icon = inbound ? ArrowDownLeft : ArrowUpRight;
  const title = entry ? "تعديل الحركة" : inbound ? "تسجيل إيراد" : "تسجيل مصروف";
  return (
    <Dialog
      title={title}
      wide
      trigger={(open) =>
        entry ? (
          <button type="button" onClick={open} className={btn("ghost", "sm")} aria-label="تعديل الحركة" title="تعديل">
            <Pencil className="size-4" />
          </button>
        ) : (
          <button type="button" onClick={open} className={btn(primary ? "primary" : "secondary")}>
            <Icon className="size-4" /> {inbound ? "إيراد جديد" : "مصروف جديد"}
          </button>
        )
      }
    >
      {(close) => <EntryForm direction={direction} options={options} entry={entry} close={close} />}
    </Dialog>
  );
}

function EntryForm({ direction, options, entry, close }: { direction: "IN" | "OUT"; options: EntryOptions; entry?: EntryValues; close: () => void }) {
  const inbound = direction === "IN";
  // Keep the entry's own category selectable even if it was disabled since.
  const cats = entry && !options.categories.some((c) => c.id === entry.categoryId) ? [...options.categories, { id: entry.categoryId, name: "التصنيف الحالي (موقوف)" }] : options.categories;
  const [newCat, setNewCat] = useState(cats.length === 0);
  const [currency, setCurrency] = useState<"IQD" | "USD">(entry?.currency ?? "IQD");
  const [amount, setAmount] = useState(entry ? String(entry.amount) : "");
  const [rate, setRate] = useState(entry ? String(entry.fxRate) : "");
  const [party, setParty] = useState<"team" | "other">(entry?.counterpartyName ? "other" : "team");
  const [removeReceipt, setRemoveReceipt] = useState(false);

  const effRate = Number(rate) || options.latestRate || 0;
  const amt = Number(amount) || 0;
  const other = currency === "USD" ? amt * effRate : effRate ? amt / effRate : 0;

  return (
    <ActionForm action={saveCashEntry} onSuccess={close} className="space-y-4">
      {entry && <input type="hidden" name="id" value={entry.id} />}
      <input type="hidden" name="direction" value={direction} />
      <input type="hidden" name="currency" value={currency} />

      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <Field label={`المبلغ (${currency === "USD" ? "دولار" : "دينار"})`}>
          <Input
            name="amount"
            inputMode="decimal"
            dir="ltr"
            required
            autoFocus
            value={amount === "" ? "" : currency === "USD" ? amount : fmtNum(Number(amount))}
            onChange={(e) => setAmount(e.target.value.replace(currency === "USD" ? /[^\d.]/g : /[^\d]/g, ""))}
            className="num text-start"
            placeholder="0"
          />
        </Field>
        <div>
          <span className="mb-1.5 block text-caption font-medium text-ink">العملة</span>
          <div role="radiogroup" aria-label="العملة" className="flex rounded-s border border-line p-0.5">
            {(["IQD", "USD"] as const).map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={currency === c}
                onClick={() => { setCurrency(c); setAmount(""); }}
                className={cx("rounded-s px-3 py-1.5 text-caption font-medium", currency === c ? "bg-petrol text-white" : "text-slate hover:text-ink")}
              >
                {c === "IQD" ? "دينار" : "دولار"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="سعر الصرف (دينار لكل دولار)" hint={options.latestRate ? `يُترك فارغاً لاستخدام سعر الشركة في تاريخ الحركة (آخر سعر ${fmtNum(options.latestRate)})` : "لا يوجد سعر مسجّل: أدخل السعر هنا أو من صفحة أسعار الصرف"}>
          <Input name="fxRate" inputMode="decimal" dir="ltr" value={rate} onChange={(e) => setRate(e.target.value.replace(/[^\d.]/g, ""))} className="num text-start" placeholder={options.latestRate ? String(options.latestRate) : "1310"} />
        </Field>
        <div className="rounded-s bg-paper px-3 py-2.5 text-caption text-slate">
          <span className="block">ما يعادله</span>
          <bdi className="num mt-0.5 block font-display text-title font-semibold text-ink">
            {amt && effRate ? (currency === "USD" ? `${fmtNum(other)} د.ع` : `$${other.toLocaleString("en-US", { maximumFractionDigits: 2 })}`) : "—"}
          </bdi>
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-caption font-medium text-ink">التصنيف</span>
          {cats.length > 0 && (
            <button type="button" onClick={() => setNewCat((v) => !v)} className="text-caption text-petrol hover:underline">
              {newCat ? "اختيار تصنيف موجود" : "تصنيف جديد"}
            </button>
          )}
        </div>
        {newCat ? (
          <Input name="newCategory" required maxLength={60} aria-label="تصنيف جديد" placeholder={inbound ? "مثال: عمولة إيجار" : "مثال: صيانة المكتب"} />
        ) : (
          <Select name="categoryId" required aria-label="التصنيف" options={cats.map((c) => ({ value: c.id, label: c.name }))} placeholder="اختر التصنيف" defaultValue={entry?.categoryId ?? ""} />
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={inbound ? "تاريخ القبض" : "تاريخ الصرف"}>
          <Input type="date" name="date" required defaultValue={entry?.date ?? new Date().toISOString().slice(0, 10)} dir="ltr" className="num text-start" />
        </Field>
        <Field label="طريقة الدفع">
          <Select name="method" options={methods} defaultValue={entry?.method ?? "CASH"} />
        </Field>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-caption font-medium text-ink">{inbound ? "الدافع" : "المستلم"}</span>
          <button type="button" onClick={() => setParty((p) => (p === "team" ? "other" : "team"))} className="text-caption text-petrol hover:underline">
            {party === "team" ? "جهة من خارج الفريق" : "شخص من الفريق"}
          </button>
        </div>
        {party === "team" ? (
          <Select name="counterpartyUserId" aria-label={inbound ? "الدافع" : "المستلم"} options={options.team.map((u) => ({ value: u.id, label: u.name }))} placeholder="بدون" defaultValue={entry?.counterpartyUserId ?? ""} />
        ) : (
          <Input name="counterpartyName" maxLength={120} aria-label={inbound ? "الدافع" : "المستلم"} defaultValue={entry?.counterpartyName ?? ""} placeholder={inbound ? "مثال: مكتب الكرادة للعقارات" : "مثال: شركة الصيانة"} />
        )}
      </div>

      <Field label="المشروع" hint="اختياري، لربط الحركة بمشروع في التقارير">
        <Select name="projectId" options={options.projects.map((p) => ({ value: p.id, label: p.name }))} placeholder="بدون مشروع" defaultValue={entry?.projectId ?? ""} />
      </Field>

      <Field label="البيان">
        <Textarea name="description" rows={2} maxLength={2000} defaultValue={entry?.description ?? ""} placeholder={inbound ? "مثال: عمولة عقد إيجار شقة في المنصور" : "مثال: فاتورة المولّدة لشهر كانون الأول"} />
      </Field>

      <div>
        <span className="mb-1.5 block text-caption font-medium text-ink">الوصل (صورة أو PDF)</span>
        {entry?.receiptUrl && !removeReceipt && (
          <div className="mb-2 flex items-center gap-3 text-caption">
            <a href={entry.receiptUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-petrol hover:underline">
              <FileText className="size-4" /> عرض الوصل الحالي
            </a>
            <button type="button" onClick={() => setRemoveReceipt(true)} className="text-flag hover:underline">حذف الوصل</button>
          </div>
        )}
        {removeReceipt && <input type="hidden" name="removeReceipt" value="1" />}
        {removeReceipt && <p className="mb-2 text-caption text-flag">سيُحذف الوصل الحالي عند الحفظ.</p>}
        <input type="file" name="receipt" accept="image/*,application/pdf" className="block w-full text-caption text-slate file:me-3 file:rounded-s file:border file:border-line file:bg-surface file:px-3 file:py-1.5 file:text-caption file:text-ink" />
        <span className="mt-1 block text-micro text-slate">{entry?.receiptUrl ? "اختيار ملف جديد يستبدل الوصل الحالي." : "اختياري. صورة أو PDF حتى ١٠ ميغابايت."}</span>
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={close} className={btn("ghost")}>إلغاء</button>
        <SubmitButton pendingLabel="جارٍ الحفظ...">{entry ? "حفظ التعديل" : inbound ? "تسجيل الإيراد" : "تسجيل المصروف"}</SubmitButton>
      </div>
    </ActionForm>
  );
}
