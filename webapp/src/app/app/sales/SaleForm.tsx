"use client";
// The sale editor with a live commission preview. computeTotals runs on every keystroke here
// and again on the server when saving, so the preview and the stored totals always agree.
import { useActionState, useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import type { BaseMode, EmploymentType, Role, SplitRole } from "@prisma/client";
import { AlertCircle, CheckCircle2, LoaderCircle, Paperclip, Plus, Trash2, UserPlus, Users, X } from "lucide-react";
import { computeTotals, commissionErrorLabel } from "@/lib/commission";
import { fmtNum, fmtUsd } from "@/lib/money";
import { baseModeLabel, employmentLabel, roleLabel, splitRoleLabel } from "@/lib/labels";
import { Card, Field, Num, btn, cx, inputClass } from "@/components/ui";
import type { ActionResult } from "@/components/client";
import { Waterfall } from "./Waterfall";
import { ATTACHMENT_SLOTS } from "./slots";
import { Select } from "@/components/select";

export type FormUnit = { id: string; code: string; areaSize: number; bedrooms: number; floor: number; type: string | null; priceIqd: number; status: string };
export type FormProject = { id: string; name: string; developer: string; defaultCommissionPct: number; units: FormUnit[] };
export type FormMember = { id: string; name: string; role: Role; employmentType: EmploymentType };
export type FormRow = {
  id: string | null; userId: string | null; recipientName: string | null; role: SplitRole; baseMode: BaseMode;
  percentage: number; amountOverride: number | null; paidIqd: number;
};
export type FormAttachment = { slot: number; originalName: string };
export type FormInitial = {
  customerId: string;
  projectId: string;
  unitId: string;
  saleDate: string;
  bookingPaymentDate: string;
  contractDate: string;
  totalPriceIqd: number;
  fxRateIqdPerUsd: number;
  commissionPct: number;
  commissionIqdOverride: number | null;
  adminFeePct: number;
  adminFeeIqdOverride: number | null;
  topupPct: number;
  topupIqdOverride: number | null;
  topupAffectsPool: boolean;
  topupName: string;
  kickbackPct: number;
  kickbackIqdOverride: number | null;
  kickbackName: string;
  notes: string;
  splits: FormRow[];
};

// legacy = an older free-text recipient (before recipients had to be person records); kept until replaced.
type Row = { k: string; id: string | null; userId: string; name: string; legacy: boolean; role: SplitRole; baseMode: BaseMode; percentage: string; override: string; paid: number };
const emptyCustomer = { name: "", phone: "", email: "", address: "", nationalIdNo: "", notes: "" };
const emptyUnit = { code: "", propertyTypeAr: "", floor: "", areaSize: "", priceIqd: "" };

const ROLES = Object.keys(splitRoleLabel) as SplitRole[];
const MODES = Object.keys(baseModeLabel) as BaseMode[];
const ov = (s: string) => (s.trim() === "" ? null : toNum(s));
const toNum = (s: string) => (s.trim() === "" ? 0 : Number(s.replace(/,/g, "")) || 0);
let seq = 0;
const key = () => `r${++seq}`;

function MoneyInput({ value, onChange, ...rest }: { value: string; onChange: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return (
    <input
      {...rest}
      inputMode="numeric"
      dir="ltr"
      value={value === "" ? "" : fmtNum(toNum(value))}
      onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, ""))}
      className={cx(inputClass, "num text-start", rest.className)}
    />
  );
}

function PctInput({ value, onChange, ...rest }: { value: string; onChange: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return (
    <div className="relative">
      <input
        {...rest}
        type="number"
        step="0.01"
        min={0}
        max={100}
        dir="ltr"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cx(inputClass, "num pe-7 text-start", rest.className)}
      />
      <span className="pointer-events-none absolute inset-y-0 start-3 grid place-items-center text-caption text-slate">%</span>
    </div>
  );
}

function AmountRow({
  label, basis, pct, setPct, override, setOverride, resolvedPct, amount, sign, children,
}: {
  label: string; basis: string; pct: string; setPct: (v: string) => void; override: string; setOverride: (v: string) => void;
  resolvedPct: number; amount: number; sign?: "+" | "−"; children?: React.ReactNode;
}) {
  const typed = override.trim() !== "";
  return (
    <div className="px-5 py-4">
      <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1.3fr)_110px_minmax(0,1fr)_minmax(0,1fr)]">
        <div className="pb-1.5">
          <p className="font-medium text-ink">{label}</p>
          <p className="text-micro text-slate">{basis}</p>
        </div>
        <label className="block">
          <span className="mb-1 block text-micro text-slate">النسبة</span>
          <PctInput value={typed ? String(resolvedPct) : pct} disabled={typed} onChange={setPct} />
        </label>
        <label className="block">
          <span className="mb-1 block text-micro text-slate">أو مبلغ ثابت (د.ع)</span>
          <MoneyInput value={override} onChange={setOverride} placeholder="اختياري" />
        </label>
        <div className="rounded-s bg-paper px-3 py-2 text-end">
          <Num className={cx("font-display font-semibold", amount ? "text-ink" : "text-slate")}>
            {amount && sign ? sign : ""}{fmtNum(amount)} <span className="text-caption font-normal text-slate">د.ع</span>
          </Num>
        </div>
      </div>
      {children}
    </div>
  );
}

function ActionButtons({ isDraft, blocked, confirmBlocked }: { isDraft: boolean; blocked: boolean; confirmBlocked: boolean }) {
  const { pending, data } = useFormStatus();
  const intent = data?.get("intent");
  const spin = <LoaderCircle className="size-4 animate-spin" />;
  if (!isDraft)
    return (
      <button type="submit" name="intent" value="save" disabled={pending || blocked} className={btn("primary")}>
        {pending ? spin : <CheckCircle2 className="size-4" />} حفظ البيع
      </button>
    );
  return (
    <>
      <button type="submit" name="intent" value="draft" disabled={pending || blocked} className={btn("secondary")}>
        {pending && intent === "draft" && spin} حفظ المسودة
      </button>
      <button type="submit" name="intent" value="confirm" disabled={pending || blocked || confirmBlocked} className={btn("primary")}>
        {pending && intent === "confirm" ? spin : <CheckCircle2 className="size-4" />} تأكيد البيع
      </button>
    </>
  );
}

export function SaleForm({
  action,
  initial,
  clients,
  projects,
  team,
  isDraft,
  attachments = [],
}: {
  action: (prev: ActionResult, form: FormData) => Promise<ActionResult>;
  initial: FormInitial;
  clients: { id: string; name: string; phone: string }[];
  projects: FormProject[];
  team: FormMember[];
  isDraft: boolean;
  attachments?: FormAttachment[];
}) {
  const [state, formAction] = useActionState(action, null);
  const [customerId, setCustomerId] = useState(initial.customerId);
  const [newCustomer, setNewCustomer] = useState<typeof emptyCustomer | null>(null);
  const [projectId, setProjectId] = useState(initial.projectId);
  const [unitId, setUnitId] = useState(initial.unitId);
  const [newUnit, setNewUnit] = useState<typeof emptyUnit | null>(null);
  const [saleDate, setSaleDate] = useState(initial.saleDate);
  const [bookingDate, setBookingDate] = useState(initial.bookingPaymentDate);
  const [contractDate, setContractDate] = useState(initial.contractDate);
  const [price, setPrice] = useState(initial.totalPriceIqd ? String(initial.totalPriceIqd) : "");
  const [fx, setFx] = useState(String(initial.fxRateIqdPerUsd));
  const [commissionPct, setCommissionPct] = useState(String(initial.commissionPct));
  const [adminFeePct, setAdminFeePct] = useState(String(initial.adminFeePct));
  const [kickbackPct, setKickbackPct] = useState(String(initial.kickbackPct));
  const ovStr = (v: number | null) => (v != null ? String(v) : "");
  const [commissionOv, setCommissionOv] = useState(ovStr(initial.commissionIqdOverride));
  const [adminFeeOv, setAdminFeeOv] = useState(ovStr(initial.adminFeeIqdOverride));
  const [kickbackOv, setKickbackOv] = useState(ovStr(initial.kickbackIqdOverride));
  const [topupPct, setTopupPct] = useState(String(initial.topupPct));
  const [topupOv, setTopupOv] = useState(ovStr(initial.topupIqdOverride));
  const [topupAffectsPool, setTopupAffectsPool] = useState(initial.topupAffectsPool);
  const [topupName, setTopupName] = useState(initial.topupName);
  const [kickbackName, setKickbackName] = useState(initial.kickbackName);
  const [notes, setNotes] = useState(initial.notes);
  const [picked, setPicked] = useState<Record<number, string>>({});
  const [rows, setRows] = useState<Row[]>(() =>
    initial.splits.map((s) => ({
      k: key(),
      id: s.id,
      userId: s.userId ?? "",
      name: s.recipientName ?? "",
      legacy: !s.userId && !!s.recipientName && s.role !== "OWNER_CASHBACK",
      role: s.role,
      baseMode: s.baseMode,
      percentage: String(s.percentage),
      override: s.amountOverride != null ? String(s.amountOverride) : "",
      paid: s.paidIqd,
    })),
  );

  const project = projects.find((p) => p.id === projectId);
  const buyerName = newCustomer ? newCustomer.name : (clients.find((c) => c.id === customerId)?.name ?? "");
  const memberName = (id: string) => team.find((m) => m.id === id)?.name ?? "";
  const fxNum = toNum(fx);
  const recipientOf = (r: Row) => (r.role === "OWNER_CASHBACK" || r.legacy ? { userId: null, recipientName: r.name } : { userId: r.userId || null, recipientName: null });

  const totals = useMemo(
    () =>
      computeTotals({
        totalPriceIqd: toNum(price),
        commissionPct: toNum(commissionPct),
        commissionIqdOverride: ov(commissionOv),
        adminFeePct: toNum(adminFeePct),
        adminFeeIqdOverride: ov(adminFeeOv),
        topupPct: toNum(topupPct),
        topupIqdOverride: ov(topupOv),
        topupAffectsPool,
        kickbackPct: toNum(kickbackPct),
        kickbackIqdOverride: ov(kickbackOv),
        splits: rows.map((r) => ({
          k: r.k,
          ...recipientOf(r),
          role: r.role,
          baseMode: r.baseMode,
          percentage: toNum(r.percentage),
          amountOverride: r.override.trim() === "" ? null : toNum(r.override),
        })),
      }),
    [price, commissionPct, adminFeePct, kickbackPct, topupPct, topupAffectsPool, commissionOv, adminFeeOv, topupOv, kickbackOv, rows],
  );
  const byKey = new Map(totals.splits.map((s) => [(s as unknown as { k: string }).k, s]));

  const problems: string[] = [];
  if (totals.error) problems.push(commissionErrorLabel[totals.error]);
  if ([commissionPct, adminFeePct, kickbackPct, topupPct, ...rows.map((r) => r.percentage)].some((v) => toNum(v) < 0 || toNum(v) > 100))
    problems.push("النسب يجب أن تكون بين 0 و 100");
  if (rows.some((r) => (r.role === "OWNER_CASHBACK" ? !r.name.trim() : !r.legacy && !r.userId))) problems.push("حدّد مستفيد كل حصة");
  if (rows.some((r) => r.paid > (byKey.get(r.k)?.amountIqd ?? 0) + 0.01)) problems.push("لا يمكن تخفيض حصة إلى أقل مما دُفع لها");
  if (totals.kickbackIqd > 0 && !kickbackName.trim()) problems.push("اكتب اسم مستلم العمولة الخارجية");
  if (totals.topupIqd > 0 && !topupAffectsPool && !topupName.trim()) problems.push("اكتب اسم مستلم تعزيز المطوّر، أو أضفه إلى صافي العمولة");
  if (!(fxNum > 0)) problems.push("سعر الصرف غير صالح");
  if (newCustomer ? !newCustomer.name.trim() || !newCustomer.phone.trim() : !customerId) problems.push(newCustomer ? "اكتب اسم المشتري الجديد ورقم هاتفه" : "اختر العميل المشتري");
  if (newUnit && !newUnit.code.trim()) problems.push("اكتب رقم الوحدة الجديدة");
  const confirmMissing: string[] = [];
  if (!projectId) confirmMissing.push("المشروع");
  if (!(toNum(price) > 0)) confirmMissing.push("سعر البيع");

  const nul = (v: string) => v.trim() || null;
  const payload = JSON.stringify({
    customerId: newCustomer ? null : customerId || null,
    newCustomer: newCustomer && {
      name: newCustomer.name.trim(), phone: newCustomer.phone.trim(), email: nul(newCustomer.email), address: nul(newCustomer.address),
      nationalIdNo: nul(newCustomer.nationalIdNo), notes: nul(newCustomer.notes),
    },
    projectId: projectId || null,
    unitId: newUnit ? null : unitId || null,
    newUnit: newUnit && {
      code: newUnit.code.trim(), propertyTypeAr: nul(newUnit.propertyTypeAr), floor: newUnit.floor.trim() === "" ? null : Number(newUnit.floor),
      areaSize: newUnit.areaSize.trim() === "" ? null : toNum(newUnit.areaSize), priceIqd: newUnit.priceIqd.trim() === "" ? null : toNum(newUnit.priceIqd),
    },
    saleDate: saleDate || null,
    bookingPaymentDate: bookingDate || null,
    contractDate: contractDate || null,
    totalPriceIqd: toNum(price),
    fxRateIqdPerUsd: fxNum,
    commissionPct: toNum(commissionPct),
    commissionIqdOverride: ov(commissionOv),
    adminFeePct: toNum(adminFeePct),
    adminFeeIqdOverride: ov(adminFeeOv),
    topupPct: toNum(topupPct),
    topupIqdOverride: ov(topupOv),
    topupAffectsPool,
    topupName: topupName || null,
    kickbackPct: toNum(kickbackPct),
    kickbackIqdOverride: ov(kickbackOv),
    kickbackName: kickbackName || null,
    notes: notes || null,
    splits: rows.map((r) => ({
      id: r.id,
      ...recipientOf(r),
      role: r.role,
      baseMode: r.baseMode,
      percentage: toNum(r.percentage),
      amountOverride: r.override.trim() === "" ? null : toNum(r.override),
    })),
  });

  const update = (k: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.k === k ? { ...r, ...patch } : r)));
  const addRow = (role: SplitRole) =>
    setRows((rs) => [
      ...rs,
      {
        k: key(), id: null, userId: "", name: role === "OWNER_CASHBACK" ? buyerName : "", legacy: false, role, paid: 0, override: "",
        baseMode: role === "AGENT" && !rs.some((r) => r.role === "AGENT") ? "TOTAL" : "REMAINDER",
        percentage: role === "AGENT" ? "40" : role === "MANAGER" ? "10" : "5",
      },
    ]);
  const setRole = (r: Row, role: SplitRole) =>
    update(r.k, role === "OWNER_CASHBACK" ? { role, userId: "", legacy: false, name: r.name || buyerName } : { role, name: r.legacy ? r.name : "" });

  // Picking a person suggests the matching split role (agent → وكيل, partner → شريك…), never forces it.
  const suggestRole: Partial<Record<Role, SplitRole>> = { AGENT: "AGENT", RENTAL_AGENT: "AGENT", MANAGER: "MANAGER", PARTNER: "PARTNER", REFERRAL: "REFERRAL", EXTERNAL: "EXTERNAL" };
  const pickMember = (r: Row, value: string) => {
    const m = team.find((t) => t.id === value);
    const role = m ? suggestRole[m.role] : undefined;
    update(r.k, { userId: value, legacy: false, name: "", ...(role && r.userId === "" ? { role } : {}) });
  };
  const groups = [
    { label: "الفريق", items: team.filter((m) => !["PARTNER", "REFERRAL", "EXTERNAL"].includes(m.role)) },
    { label: "شركاء ومُحيلون وجهات خارجية", items: team.filter((m) => ["PARTNER", "REFERRAL", "EXTERNAL"].includes(m.role)) },
  ].filter((g) => g.items.length);

  const waterfall = {
    totalPriceIqd: toNum(price),
    fx: fxNum,
    commissionPct: totals.commissionPct,
    commissionIqd: totals.commissionIqd,
    adminFeePct: totals.adminFeePct,
    adminFeeIqd: totals.adminFeeIqd,
    topupPct: totals.topupPct,
    topupIqd: totals.topupIqd,
    topupAffectsPool,
    topupName,
    kickbackPct: totals.kickbackPct,
    kickbackIqd: totals.kickbackIqd,
    kickbackName,
    netCommissionIqd: totals.netCommissionIqd,
    companyShareIqd: totals.companyShareIqd,
    splits: totals.splits.map((s) => ({
      name: s.userId ? memberName(s.userId) : (s.recipientName ?? ""),
      role: s.role,
      baseMode: s.baseMode,
      percentage: s.percentage,
      baseIqd: s.baseIqd,
      amountIqd: s.amountIqd,
    })),
  };
  const blocked = problems.length > 0 || (!isDraft && confirmMissing.length > 0);
  const confirmBlocked = confirmMissing.length > 0;
  const nc = (patch: Partial<typeof emptyCustomer>) => setNewCustomer((c) => ({ ...(c ?? emptyCustomer), ...patch }));
  const nu = (patch: Partial<typeof emptyUnit>) => setNewUnit((u) => ({ ...(u ?? emptyUnit), ...patch }));
  const linkBtn = "flex items-center gap-1 text-micro font-medium text-petrol hover:underline";

  return (
    <form action={formAction} className="grid items-start gap-6 pb-24 xl:grid-cols-[minmax(0,1fr)_420px] xl:pb-0">
      <input type="hidden" name="payload" value={payload} />
      <div className="space-y-6">
        <Card title="الصفقة">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <span className="mb-1.5 flex items-center justify-between text-caption font-medium text-ink">
                العميل المشتري
                <button type="button" onClick={() => setNewCustomer(newCustomer ? null : { ...emptyCustomer })} className={linkBtn}>
                  {newCustomer ? <><X className="size-3" /> اختيار عميل مسجل</> : <><UserPlus className="size-3" /> عميل جديد</>}
                </button>
              </span>
              {newCustomer ? (
                <div className="grid gap-3 rounded-m border border-line bg-paper/50 p-4 sm:grid-cols-2">
                  <Field label="الاسم الكامل"><input value={newCustomer.name} onChange={(e) => nc({ name: e.target.value })} className={inputClass} required placeholder="مثال: علي حسين الربيعي" /></Field>
                  <Field label="رقم الهاتف"><input value={newCustomer.phone} onChange={(e) => nc({ phone: e.target.value })} className={cx(inputClass, "num text-start")} dir="ltr" inputMode="tel" required placeholder="07XX XXX XXXX" /></Field>
                  <Field label="البريد الإلكتروني"><input value={newCustomer.email} onChange={(e) => nc({ email: e.target.value })} className={cx(inputClass, "text-start")} dir="ltr" type="email" placeholder="اختياري" /></Field>
                  <Field label="رقم الهوية"><input value={newCustomer.nationalIdNo} onChange={(e) => nc({ nationalIdNo: e.target.value })} className={cx(inputClass, "num text-start")} dir="ltr" placeholder="اختياري" /></Field>
                  <Field label="العنوان" className="sm:col-span-2"><input value={newCustomer.address} onChange={(e) => nc({ address: e.target.value })} className={inputClass} placeholder="اختياري، مثال: بغداد، المنصور" /></Field>
                  <Field label="ملاحظات" className="sm:col-span-2"><input value={newCustomer.notes} onChange={(e) => nc({ notes: e.target.value })} className={inputClass} placeholder="اختياري" /></Field>
                </div>
              ) : (
                <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className={cx(inputClass, "pe-8")} aria-label="العميل المشتري">
                  <option value="">اختر العميل</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} · {c.phone.replace(/^\+964/, "0")}
                    </option>
                  ))}
                </Select>
              )}
            </div>
            <Field label="المشروع" hint={project ? `المطوّر: ${project.developer} · العمولة الافتراضية ${project.defaultCommissionPct}%` : undefined}>
              <Select
                value={projectId}
                onChange={(e) => {
                  const p = projects.find((x) => x.id === e.target.value);
                  setProjectId(e.target.value);
                  setUnitId("");
                  if (p) setCommissionPct(String(p.defaultCommissionPct));
                }}
                className={cx(inputClass, "pe-8")}
              >
                <option value="">اختر المشروع</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
            <div>
              <span className="mb-1.5 flex items-center justify-between text-caption font-medium text-ink">
                الوحدة
                {project && (
                  <button type="button" onClick={() => setNewUnit(newUnit ? null : { ...emptyUnit })} className={linkBtn}>
                    {newUnit ? <><X className="size-3" /> اختيار وحدة مسجلة</> : <><Plus className="size-3" /> وحدة جديدة</>}
                  </button>
                )}
              </span>
              {!newUnit && (
                <Select
                  value={unitId}
                  disabled={!project}
                  aria-label="الوحدة"
                  onChange={(e) => {
                    const u = project?.units.find((x) => x.id === e.target.value);
                    setUnitId(e.target.value);
                    if (u) setPrice(String(u.priceIqd));
                  }}
                  className={cx(inputClass, "pe-8")}
                >
                  <option value="">{project ? (project.units.length ? "اختر الوحدة (اختياري)" : "لا وحدات مسجلة، أضف وحدة جديدة") : "اختر المشروع أولاً"}</option>
                  {project?.units.map((u) => (
                    <option key={u.id} value={u.id} disabled={u.status === "SOLD" && u.id !== initial.unitId}>
                      {u.code} · {u.areaSize} م² · {u.bedrooms} غرف · {fmtNum(u.priceIqd)} د.ع{u.status === "SOLD" ? " · مُباعة" : u.status === "RESERVED" ? " · محجوزة" : ""}
                    </option>
                  ))}
                </Select>
              )}
            </div>
            {newUnit && (
              <div className="grid gap-3 rounded-m border border-line bg-paper/50 p-4 sm:col-span-2 sm:grid-cols-5">
                <Field label="رقم الوحدة"><input value={newUnit.code} onChange={(e) => nu({ code: e.target.value })} className={cx(inputClass, "num text-start")} dir="ltr" required placeholder="A-12" /></Field>
                <Field label="النوع"><input value={newUnit.propertyTypeAr} onChange={(e) => nu({ propertyTypeAr: e.target.value })} className={inputClass} placeholder="شقة" /></Field>
                <Field label="الطابق"><input value={newUnit.floor} onChange={(e) => nu({ floor: e.target.value.replace(/[^\d-]/g, "") })} className={cx(inputClass, "num text-start")} dir="ltr" inputMode="numeric" /></Field>
                <Field label="المساحة (م²)"><input value={newUnit.areaSize} onChange={(e) => nu({ areaSize: e.target.value.replace(/[^\d]/g, "") })} className={cx(inputClass, "num text-start")} dir="ltr" inputMode="numeric" /></Field>
                <Field label="السعر (د.ع)"><MoneyInput value={newUnit.priceIqd} onChange={(v) => { nu({ priceIqd: v }); setPrice(v); }} placeholder="سعر البيع" /></Field>
              </div>
            )}
            <Field label="سعر البيع (د.ع)">
              <MoneyInput value={price} onChange={setPrice} placeholder="0" />
              <span className="mt-1 block text-micro text-slate">
                {toNum(price) > 0 && fxNum > 0 ? <>يعادل <Num>{fmtUsd(toNum(price) / fxNum)}</Num></> : "يُملأ تلقائياً عند اختيار الوحدة"}
              </span>
            </Field>
            <Field label="سعر الصرف (د.ع لكل دولار)" hint="آخر سعر مسجّل، عدّله إن اختلف يوم البيع">
              <MoneyInput value={fx} onChange={setFx} />
            </Field>
            <div className="grid gap-4 sm:col-span-2 sm:grid-cols-3">
              <Field label="تاريخ البيع">
                <input type="date" value={saleDate} onChange={(e) => setSaleDate(e.target.value)} className={cx(inputClass, "num text-start")} dir="ltr" />
              </Field>
              <Field label="تاريخ دفعة الحجز">
                <input type="date" value={bookingDate} onChange={(e) => setBookingDate(e.target.value)} className={cx(inputClass, "num text-start")} dir="ltr" />
              </Field>
              <Field label="تاريخ توقيع العقد">
                <input type="date" value={contractDate} onChange={(e) => setContractDate(e.target.value)} className={cx(inputClass, "num text-start")} dir="ltr" />
              </Field>
            </div>
          </div>
        </Card>

        <Card title="العمولة والخصومات" bodyClassName="p-0">
          <div className="divide-y divide-line/70">
            <AmountRow label="العمولة" basis="من سعر البيع" pct={commissionPct} setPct={setCommissionPct} override={commissionOv} setOverride={setCommissionOv} resolvedPct={totals.commissionPct} amount={totals.commissionIqd} />
            <AmountRow label="رسوم إدارية" basis="من العمولة، يخصمها المطوّر" pct={adminFeePct} setPct={setAdminFeePct} override={adminFeeOv} setOverride={setAdminFeeOv} resolvedPct={totals.adminFeePct} amount={totals.adminFeeIqd} sign="−" />
            <AmountRow
              label="تعزيز المطوّر (Top-up)"
              basis="من سعر البيع، مكافأة إضافية من المطوّر"
              pct={topupPct}
              setPct={setTopupPct}
              override={topupOv}
              setOverride={setTopupOv}
              resolvedPct={totals.topupPct}
              amount={totals.topupIqd}
              sign={topupAffectsPool ? "+" : undefined}
            >
              {totals.topupIqd > 0 && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="flex items-center gap-2 text-caption text-ink">
                    <input type="checkbox" checked={topupAffectsPool} onChange={(e) => setTopupAffectsPool(e.target.checked)} className="size-4 accent-petrol" />
                    يُضاف إلى صافي العمولة ويُوزَّع مع الحصص
                  </label>
                  {!topupAffectsPool && (
                    <input value={topupName} onChange={(e) => setTopupName(e.target.value)} className={inputClass} placeholder="مستلم التعزيز، مثال: سيف العامري" aria-label="مستلم التعزيز" />
                  )}
                </div>
              )}
            </AmountRow>
            <AmountRow
              label="عمولة خارجية (Kickback)"
              basis="من العمولة، تُدفع لطرف خارجي"
              pct={kickbackPct}
              setPct={setKickbackPct}
              override={kickbackOv}
              setOverride={setKickbackOv}
              resolvedPct={totals.kickbackPct}
              amount={totals.kickbackIqd}
              sign="−"
            >
              {totals.kickbackIqd > 0 && (
                <input value={kickbackName} onChange={(e) => setKickbackName(e.target.value)} className={cx(inputClass, "mt-3")} placeholder="مستلم العمولة الخارجية، مثال: مكتب الكرادة للعقارات" aria-label="مستلم العمولة الخارجية" />
              )}
            </AmountRow>
          </div>
        </Card>

        <Card
          title="حصص العمولة"
          actions={
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => addRow("AGENT")} className={btn("secondary", "sm")}><Plus className="size-3.5" /> وكيل</button>
              <button type="button" onClick={() => addRow("MANAGER")} className={btn("secondary", "sm")}><Plus className="size-3.5" /> مدير</button>
              <button type="button" onClick={() => addRow("REFERRAL")} className={btn("secondary", "sm")}><Plus className="size-3.5" /> مُحيل أو شريك</button>
              <button type="button" onClick={() => addRow("OWNER_CASHBACK")} className={btn("secondary", "sm")}><Plus className="size-3.5" /> كاش باك للمشتري</button>
            </div>
          }
          bodyClassName="p-0"
        >
          {rows.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <Users className="mx-auto size-6 text-slate/60" strokeWidth={1.75} />
              <p className="mt-2 font-medium text-ink">لا توجد حصص</p>
              <p className="mt-1 text-caption text-slate">أضف الوكلاء والمدير وأي مُحيل. ما يتبقى من الصافي يذهب للشركة.</p>
            </div>
          ) : (
            <ol className="divide-y divide-line/70">
              {rows.map((r, idx) => {
                const c = byKey.get(r.k);
                const belowPaid = r.paid > (c?.amountIqd ?? 0) + 0.01;
                const member = team.find((m) => m.id === r.userId);
                return (
                  <li key={r.k} className="grid gap-x-3 gap-y-3 px-5 py-4 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.1fr)]">
                    <div>
                      <span className="mb-1 flex items-center justify-between text-micro text-slate">
                        <span>{r.role === "OWNER_CASHBACK" ? "مستلم الكاش باك" : "المستفيد"} <Num>{idx + 1}</Num></span>
                        {member && <span>{roleLabel[member.role]} · {employmentLabel[member.employmentType]}</span>}
                      </span>
                      {r.role === "OWNER_CASHBACK" ? (
                        <input value={r.name} onChange={(e) => update(r.k, { name: e.target.value })} placeholder="اسم المشتري المستلم" className={inputClass} aria-label="اسم مستلم الكاش باك" />
                      ) : (
                        <Select value={r.legacy ? "" : r.userId} onChange={(e) => pickMember(r, e.target.value)} className={cx(inputClass, "pe-8")} aria-label="المستفيد">
                          <option value="">{r.legacy ? `${r.name} (اسم مكتوب سابقاً)` : "اختر شخصاً"}</option>
                          {groups.map((g) => (
                            <optgroup key={g.label} label={g.label}>
                              {g.items.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                            </optgroup>
                          ))}
                        </Select>
                      )}
                      {r.legacy && <span className="mt-1 block text-micro text-slate">مستفيد بلا سجل شخص. اختر شخصاً لاستبداله، أو اتركه كما هو.</span>}
                    </div>
                    <label className="block">
                      <span className="mb-1 block text-micro text-slate">الدور</span>
                      <Select value={r.role} onChange={(e) => setRole(r, e.target.value as SplitRole)} className={cx(inputClass, "pe-7")}>
                        {ROLES.map((x) => <option key={x} value={x}>{splitRoleLabel[x]}</option>)}
                      </Select>
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-micro text-slate">أساس الحساب</span>
                      <Select value={r.baseMode} onChange={(e) => update(r.k, { baseMode: e.target.value as BaseMode })} className={cx(inputClass, "pe-7")}>
                        {MODES.map((x) => <option key={x} value={x}>{baseModeLabel[x]}</option>)}
                      </Select>
                    </label>
                    <div className="grid grid-cols-[110px_minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-3 sm:col-span-3">
                      <label className="block">
                        <span className="mb-1 block text-micro text-slate">النسبة</span>
                        <PctInput value={r.override.trim() !== "" && c ? String(c.percentage) : r.percentage} disabled={r.override.trim() !== ""} onChange={(v) => update(r.k, { percentage: v })} />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-micro text-slate">أو مبلغ ثابت (د.ع)</span>
                        <MoneyInput value={r.override} onChange={(v) => update(r.k, { override: v })} placeholder="اختياري" />
                      </label>
                      <div className={cx("rounded-s px-3 py-1.5 text-end", belowPaid ? "bg-flag/10" : "bg-paper")}>
                        <Num className="block font-display text-bodyL font-semibold text-ink">{fmtNum(c?.amountIqd ?? 0)} <span className="text-caption font-normal text-slate">د.ع</span></Num>
                        <span className={cx("block text-micro", belowPaid ? "text-flag" : "text-slate")}>
                          {r.paid > 0 ? <>مدفوع <Num>{fmtNum(r.paid)}</Num></> : <>من أساس <Num>{fmtNum(c?.baseIqd ?? 0)}</Num></>}
                        </span>
                      </div>
                      {r.paid > 0 ? (
                        <span className="mb-1.5 grid size-8 place-items-center text-slate/50" title="عليها دفعات، لا يمكن حذفها">
                          <Trash2 className="size-4" aria-label="لا يمكن حذف حصة عليها دفعات" />
                        </span>
                      ) : (
                        <button type="button" onClick={() => setRows((rs) => rs.filter((x) => x.k !== r.k))} className={cx(btn("ghost", "sm"), "mb-1.5 hover:text-flag")} aria-label="حذف الحصة">
                          <Trash2 className="size-4" />
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          <p className="border-t border-line px-5 py-3 text-caption text-slate">
            الوكلاء يُحسبون أولاً بالتتابع، ثم الإدارة والشركاء والكاش باك من المتبقي بعد الوكلاء. المبلغ الثابت يتجاوز النسبة. الحصة التي عليها دفعات لا تُحذف ولا تقل عمّا دُفع.
          </p>
        </Card>

        <Card title="المرفقات" actions={<span className="text-micro text-slate">صور أو PDF، تُرفع عند الحفظ</span>}>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ATTACHMENT_SLOTS.map((label, i) => {
              const slot = i + 1;
              const existing = attachments.find((a) => a.slot === slot);
              const chosen = picked[slot];
              return (
                <li key={slot}>
                  <label className={cx("flex cursor-pointer items-center gap-3 rounded-m border px-3 py-3 transition-colors hover:border-petrol/50", chosen || existing ? "border-line bg-surface" : "border-dashed border-line bg-paper/40")}>
                    <Paperclip className={cx("size-4 shrink-0", chosen || existing ? "text-petrol" : "text-slate")} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-caption font-medium text-ink">{label}</span>
                      <span className="block truncate text-micro text-slate">{chosen ? `سيُرفع: ${chosen}` : existing ? existing.originalName : "اختيار ملف"}</span>
                    </span>
                    <input
                      type="file"
                      name={`att${slot}`}
                      accept="image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf"
                      className="sr-only"
                      onChange={(e) => setPicked((p) => ({ ...p, [slot]: e.target.files?.[0]?.name ?? "" }))}
                    />
                  </label>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card title="ملاحظات">
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className={cx(inputClass, "resize-y")} placeholder="شروط الدفع، أقساط المطوّر، أي تفاصيل للمحاسبة" />
        </Card>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-6">
        <Card title="توزيع العمولة" actions={<span className="text-micro text-slate">يتحدّث مع كل تعديل</span>}>
          <Waterfall data={waterfall} />
        </Card>
        <div className="hidden rounded-m border border-line bg-surface p-4 xl:block">
          <Messages problems={problems} confirmMissing={confirmMissing} isDraft={isDraft} error={state?.error} />
          <div className="flex flex-wrap justify-end gap-2">
            {/* A confirmed (or new) sale needs project and price; a draft can be saved half-filled. */}
            <ActionButtons isDraft={isDraft} blocked={blocked} confirmBlocked={confirmBlocked} />
          </div>
          {isDraft && <p className="mt-3 text-micro text-slate">التأكيد يمنح البيع رقماً مرجعياً ويدخله في كل الأرقام المالية.</p>}
        </div>
      </aside>

      {/* Mobile: sticky summary with the save buttons, so the numbers stay in view while editing. */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t lg:start-[272px] border-line bg-surface/95 px-4 py-3 shadow-float backdrop-blur xl:hidden">
        <Messages problems={problems.slice(0, 1)} confirmMissing={[]} isDraft={isDraft} error={state?.error} />
        <div className="flex items-center justify-between gap-3">
          <dl className="flex gap-4">
            <div>
              <dt className="text-micro text-slate">صافي العمولة</dt>
              <dd><Num className="font-display font-semibold text-ink">{fmtNum(totals.netCommissionIqd)}</Num></dd>
            </div>
            <div>
              <dt className="text-micro text-slate">حصة الشركة</dt>
              <dd><Num className={cx("font-display font-semibold", totals.companyShareIqd < 0 ? "text-flag" : "text-ink")}>{fmtNum(totals.companyShareIqd)}</Num></dd>
            </div>
          </dl>
          <div className="flex gap-2">
            <ActionButtons isDraft={isDraft} blocked={blocked} confirmBlocked={confirmBlocked} />
          </div>
        </div>
      </div>
    </form>
  );
}

function Messages({ problems, confirmMissing, isDraft, error }: { problems: string[]; confirmMissing: string[]; isDraft: boolean; error?: string }) {
  return (
    <>
      {problems.length > 0 && (
        <ul className="mb-3 space-y-1.5">
          {problems.map((p) => (
            <li key={p} role="alert" className="flex items-start gap-1.5 text-caption text-flag">
              <AlertCircle className="mt-0.5 size-4 shrink-0" /> {p}
            </li>
          ))}
        </ul>
      )}
      {confirmMissing.length > 0 && <p className="mb-3 text-caption text-slate">{isDraft ? "للتأكيد" : "للحفظ"} أكمل: {confirmMissing.join("، ")}</p>}
      {error && (
        <p role="alert" className="mb-3 flex items-start gap-1.5 text-caption text-flag">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error}
        </p>
      )}
    </>
  );
}
