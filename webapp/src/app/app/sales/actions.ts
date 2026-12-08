"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { FINANCE, requireAgency } from "@/lib/session";
import { confirmDraft, deleteDraft, resequence, saveSale, syncSaleMoney } from "@/lib/sales";
import { exceedsDue, expectedDevCommission } from "@/lib/commission";
import { removeFile, saveDocument, saveImage, UploadError } from "@/lib/files";
import { num, round2 } from "@/lib/money";
import type { ActionResult } from "@/components/client";

const nonNeg = z.coerce.number().finite().min(0);
const pct = z.coerce.number().finite().min(0, "النسبة لا تكون سالبة").max(100, "النسبة لا تتجاوز 100%");
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "تاريخ غير صالح").nullable();
const str = (max: number) => z.string().max(max).nullable();

const saleSchema = z.object({
  customerId: z.string().nullable(),
  newCustomer: z
    .object({ name: z.string().min(1, "اسم المشتري مطلوب").max(120), phone: z.string().max(32), email: str(120), address: str(500), nationalIdNo: str(64), notes: str(2000) })
    .nullable(),
  projectId: z.string().nullable(),
  unitId: z.string().nullable(),
  newUnit: z
    .object({ code: z.string().min(1, "رقم الوحدة مطلوب").max(64), propertyTypeAr: str(80), floor: z.coerce.number().int().min(-5).max(200).nullable(), areaSize: nonNeg.nullable(), priceIqd: nonNeg.nullable() })
    .nullable(),
  saleDate: day,
  bookingPaymentDate: day,
  contractDate: day,
  totalPriceIqd: nonNeg,
  fxRateIqdPerUsd: z.coerce.number().positive("سعر الصرف غير صالح"),
  commissionPct: pct,
  commissionIqdOverride: nonNeg.nullable(),
  adminFeePct: pct,
  adminFeeIqdOverride: nonNeg.nullable(),
  topupPct: pct,
  topupIqdOverride: nonNeg.nullable(),
  topupAffectsPool: z.boolean(),
  topupName: str(120),
  kickbackPct: pct,
  kickbackIqdOverride: nonNeg.nullable(),
  kickbackName: str(120),
  notes: str(2000),
  splits: z
    .array(
      z.object({
        id: z.string().nullable(),
        userId: z.string().nullable(),
        recipientName: str(120),
        role: z.enum(["AGENT", "MANAGER", "TEAM_LEADER", "PARTNER", "REFERRAL", "EXTERNAL", "OWNER_CASHBACK"]),
        baseMode: z.enum(["TOTAL", "REMAINDER"]),
        percentage: pct,
        amountOverride: nonNeg.nullable(),
      }),
    )
    .max(30),
});

const SLOTS = [1, 2, 3, 4, 5, 6] as const;
const files = (form: FormData, name: string) => {
  const f = form.get(name);
  return f instanceof File && f.size > 0 ? f : null;
};
const revalidateSale = (id: string) => {
  revalidatePath(`/app/sales/${id}`);
  revalidatePath("/app/sales");
  revalidatePath("/app/cash");
};

/** Replace (or fill) one attachment slot. */
async function putAttachment(agencyId: string, saleId: string, slot: number, file: File) {
  const saved = await saveDocument(file, { visibility: "private", agencyId, folder: "sales" });
  const old = await prisma.saleAttachment.findUnique({ where: { saleId_slot: { saleId, slot } } });
  const data = { url: saved.url, originalName: saved.originalName.slice(0, 190), mimeType: saved.mime, sizeBytes: saved.size, uploadedAt: new Date() };
  await prisma.saleAttachment.upsert({ where: { saleId_slot: { saleId, slot } }, update: data, create: { ...data, agencyId, saleId, slot } });
  if (old) await removeFile(old.url);
}

export async function saveSaleAction(saleId: string | null, _: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(FINANCE);
  const confirm = form.get("intent") === "confirm";
  let raw: unknown;
  try {
    raw = JSON.parse(String(form.get("payload") ?? ""));
  } catch {
    return { error: "بيانات النموذج غير صالحة" };
  }
  const parsed = saleSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "تحقق من الحقول" };

  const res = await saveSale(user.agencyId, user.id, parsed.data, { id: saleId ?? undefined, confirm });
  if ("error" in res) return { error: res.error };
  // Attachments picked on the form are stored once the sale exists (the sale save already passed the lock check).
  const failed: string[] = [];
  for (const slot of SLOTS) {
    const f = files(form, `att${slot}`);
    if (!f) continue;
    try {
      await putAttachment(user.agencyId, res.id, slot, f);
    } catch (e) {
      failed.push(e instanceof UploadError ? `${f.name}: ${e.message}` : f.name);
    }
  }
  revalidateSale(res.id);
  redirect(`/app/sales/${res.id}${failed.length ? `?upload=${encodeURIComponent(failed.join("، "))}` : ""}`);
}

/** "تأكيد الآن" from the draft banner: confirms the draft exactly as stored. */
export async function confirmSaleAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(FINANCE);
  const id = String(form.get("id"));
  const res = await confirmDraft(user.agencyId, user.id, id);
  if ("error" in res) return { error: res.error };
  revalidateSale(id);
  return { ok: true, message: "تم تأكيد البيع" };
}

export async function deleteDraftAction(form: FormData) {
  const user = await requireAgency(FINANCE);
  const res = await deleteDraft(user.agencyId, String(form.get("id")));
  if ("error" in res) return;
  revalidatePath("/app/sales");
  redirect("/app/sales?tab=drafts");
}

/** Lock / unlock: owner only, like Lintel. Records who and when. */
export async function setSaleLock(form: FormData) {
  const user = await requireAgency(["AGENCY_OWNER"]);
  const id = String(form.get("id"));
  const lock = form.get("lock") === "1";
  await prisma.sale.updateMany({
    where: { id, agencyId: user.agencyId, status: "CONFIRMED", lockedAt: lock ? null : { not: null } },
    data: lock ? { lockedAt: new Date(), lockedById: user.id } : { lockedAt: null, lockedById: null },
  });
  revalidateSale(id);
}

const moneySchema = z.object({
  amount: z.coerce.number().positive("أدخل مبلغاً أكبر من صفر"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "اختر التاريخ"),
  method: z.enum(["CASH", "ZAINCASH", "FIB", "QI_CARD", "BANK"]),
  notes: z.string().max(500).optional(),
});
const parseMoney = (form: FormData) =>
  moneySchema.safeParse({
    amount: String(form.get("amount") ?? "").replace(/[^\d.]/g, ""),
    date: form.get("date"),
    method: form.get("method"),
    notes: String(form.get("notes") ?? "") || undefined,
  });
const left = (due: number, soFar: number) => `المبلغ أكبر من المتبقي (${round2(due - soFar).toLocaleString("en-US")} د.ع)`;

// Split payments and developer receipts are NOT lock-gated: money still moves on a locked sale.
export async function recordSplitPayment(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(FINANCE);
  const parsed = parseMoney(form);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "تحقق من الحقول" };
  const split = await prisma.commissionSplit.findFirst({
    where: { id: String(form.get("splitId")), agencyId: user.agencyId },
    select: { id: true, amountIqd: true, sale: { select: { id: true, status: true } } },
  });
  if (!split) return { error: "الحصة غير موجودة" };
  if (split.sale.status !== "CONFIRMED") return { error: "أكّد البيع أولاً قبل تسجيل الدفعات" };
  const err = await prisma.$transaction(async (tx) => {
    const agg = await tx.splitPayment.aggregate({ where: { splitId: split.id }, _sum: { amountIqd: true }, _max: { seq: true } });
    const soFar = num(agg._sum.amountIqd);
    if (exceedsDue(soFar, parsed.data.amount, num(split.amountIqd))) return left(num(split.amountIqd), soFar);
    await tx.splitPayment.create({
      data: {
        agencyId: user.agencyId,
        splitId: split.id,
        seq: (agg._max.seq ?? 0) + 1,
        paidById: user.id,
        amountIqd: parsed.data.amount,
        paidOn: new Date(parsed.data.date),
        method: parsed.data.method,
        notes: parsed.data.notes?.trim() || null,
      },
    });
    await resequence(tx, "payment", split.id);
    await syncSaleMoney(tx, split.sale.id);
    return null;
  });
  if (err) return { error: err };
  revalidateSale(split.sale.id);
  return { ok: true, message: "تم تسجيل الدفعة" };
}

export async function deleteSplitPayment(form: FormData) {
  const user = await requireAgency(FINANCE);
  const p = await prisma.splitPayment.findFirst({
    where: { id: String(form.get("id")), agencyId: user.agencyId },
    select: { id: true, splitId: true, split: { select: { saleId: true } } },
  });
  if (!p) return;
  await prisma.$transaction(async (tx) => {
    await tx.splitPayment.delete({ where: { id: p.id } });
    await resequence(tx, "payment", p.splitId);
    await syncSaleMoney(tx, p.split.saleId);
  });
  revalidateSale(p.split.saleId);
}

export async function recordReceipt(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(FINANCE);
  const parsed = parseMoney(form);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "تحقق من الحقول" };
  const sale = await prisma.sale.findFirst({
    where: { id: String(form.get("saleId")), agencyId: user.agencyId },
    select: { id: true, status: true, commissionIqd: true, adminFeeIqd: true },
  });
  if (!sale) return { error: "البيع غير موجود" };
  if (sale.status !== "CONFIRMED") return { error: "أكّد البيع أولاً قبل تسجيل الاستلام" };
  const expected = expectedDevCommission(num(sale.commissionIqd), num(sale.adminFeeIqd));
  const err = await prisma.$transaction(async (tx) => {
    const agg = await tx.commissionReceipt.aggregate({ where: { saleId: sale.id }, _sum: { amountIqd: true }, _max: { seq: true } });
    const soFar = num(agg._sum.amountIqd);
    // over_receipt: never record more than the developer owes (commission − admin fee).
    if (exceedsDue(soFar, parsed.data.amount, expected)) return left(expected, soFar);
    await tx.commissionReceipt.create({
      data: {
        agencyId: user.agencyId,
        saleId: sale.id,
        seq: (agg._max.seq ?? 0) + 1,
        receivedById: user.id,
        amountIqd: parsed.data.amount,
        receivedOn: new Date(parsed.data.date),
        method: parsed.data.method,
        notes: parsed.data.notes?.trim() || null,
      },
    });
    await resequence(tx, "receipt", sale.id);
    await syncSaleMoney(tx, sale.id);
    return null;
  });
  if (err) return { error: err };
  revalidateSale(sale.id);
  return { ok: true, message: "تم تسجيل الاستلام" };
}

export async function deleteReceipt(form: FormData) {
  const user = await requireAgency(FINANCE);
  const r = await prisma.commissionReceipt.findFirst({ where: { id: String(form.get("id")), agencyId: user.agencyId }, select: { id: true, saleId: true } });
  if (!r) return;
  await prisma.$transaction(async (tx) => {
    await tx.commissionReceipt.delete({ where: { id: r.id } });
    await resequence(tx, "receipt", r.saleId);
    await syncSaleMoney(tx, r.saleId);
  });
  revalidateSale(r.saleId);
}

/** Top-up received from the developer, or kickback paid out. One running amount per sale, like Lintel. Lock-gated. */
export async function recordSaleExtra(kind: "topup" | "kickback", _: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(FINANCE);
  const parsed = parseMoney(form);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "تحقق من الحقول" };
  const sale = await prisma.sale.findFirst({
    where: { id: String(form.get("saleId")), agencyId: user.agencyId },
    select: { id: true, status: true, lockedAt: true, topupIqd: true, topupReceivedIqd: true, kickbackIqd: true, kickbackPaidIqd: true },
  });
  if (!sale) return { error: "البيع غير موجود" };
  if (sale.status !== "CONFIRMED") return { error: "أكّد البيع أولاً" };
  if (sale.lockedAt) return { error: "البيع مقفل" };
  const due = num(kind === "topup" ? sale.topupIqd : sale.kickbackIqd);
  const already = num(kind === "topup" ? sale.topupReceivedIqd : sale.kickbackPaidIqd);
  if (due <= 0) return { error: kind === "topup" ? "لا يوجد تعزيز على هذا البيع" : "لا توجد عمولة خارجية على هذا البيع" };
  if (exceedsDue(already, parsed.data.amount, due)) return { error: left(due, already) };
  const total = round2(already + parsed.data.amount);
  const date = new Date(parsed.data.date);
  await prisma.$transaction(async (tx) => {
    await tx.sale.update({
      where: { id: sale.id },
      data: kind === "topup"
        ? { topupReceivedIqd: total, topupReceivedOn: date, topupMethod: parsed.data.method }
        : { kickbackPaidIqd: total, kickbackPaidOn: date, kickbackMethod: parsed.data.method },
    });
    await syncSaleMoney(tx, sale.id);
  });
  revalidateSale(sale.id);
  return { ok: true, message: kind === "topup" ? "تم تسجيل استلام التعزيز" : "تم تسجيل دفع العمولة الخارجية" };
}

export async function resetSaleExtra(form: FormData) {
  const user = await requireAgency(FINANCE);
  const id = String(form.get("saleId"));
  const kind = form.get("kind") === "topup" ? "topup" : "kickback";
  await prisma.sale.updateMany({
    where: { id, agencyId: user.agencyId, status: "CONFIRMED", lockedAt: null },
    data: kind === "topup"
      ? { topupReceivedIqd: null, topupReceivedOn: null, topupMethod: null, topupStatus: "PENDING" }
      : { kickbackPaidIqd: null, kickbackPaidOn: null, kickbackMethod: null, kickbackStatus: "PENDING" },
  });
  revalidateSale(id);
}

// ── Files: split receipt image + 6 attachment slots. Lock-gated. ─────────────

async function unlockedSale(agencyId: string, saleId: string) {
  return prisma.sale.findFirst({ where: { id: saleId, agencyId }, select: { id: true, lockedAt: true } });
}

export async function uploadSplitReceipt(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(FINANCE);
  const split = await prisma.commissionSplit.findFirst({
    where: { id: String(form.get("splitId")), agencyId: user.agencyId },
    select: { id: true, receiptFile: true, sale: { select: { id: true, lockedAt: true, status: true } } },
  });
  if (!split) return { error: "الحصة غير موجودة" };
  if (split.sale.lockedAt) return { error: "البيع مقفل" };
  if (split.sale.status !== "CONFIRMED") return { error: "أكّد البيع أولاً" };
  const f = files(form, "file");
  if (!f) return { error: "اختر صورة الوصل" };
  try {
    const url = await saveImage(f, { visibility: "private", agencyId: user.agencyId, folder: "sales" }, 2000);
    await prisma.commissionSplit.update({ where: { id: split.id }, data: { receiptFile: url, receiptMime: "image/webp" } });
    await removeFile(split.receiptFile);
  } catch (e) {
    return { error: e instanceof UploadError ? e.message : "تعذّر رفع الصورة" };
  }
  revalidateSale(split.sale.id);
  return { ok: true, message: "تم حفظ صورة الوصل" };
}

export async function deleteSplitReceipt(form: FormData) {
  const user = await requireAgency(FINANCE);
  const split = await prisma.commissionSplit.findFirst({
    where: { id: String(form.get("splitId")), agencyId: user.agencyId, sale: { lockedAt: null } },
    select: { id: true, saleId: true, receiptFile: true },
  });
  if (!split?.receiptFile) return;
  await prisma.commissionSplit.update({ where: { id: split.id }, data: { receiptFile: null, receiptMime: null } });
  await removeFile(split.receiptFile);
  revalidateSale(split.saleId);
}

export async function uploadAttachment(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(FINANCE);
  const slot = z.coerce.number().int().min(1).max(6).safeParse(form.get("slot"));
  if (!slot.success) return { error: "خانة المرفق غير صالحة" };
  const sale = await unlockedSale(user.agencyId, String(form.get("saleId")));
  if (!sale) return { error: "البيع غير موجود" };
  if (sale.lockedAt) return { error: "البيع مقفل" };
  const f = files(form, "file");
  if (!f) return { error: "اختر ملفاً" };
  try {
    await putAttachment(user.agencyId, sale.id, slot.data, f);
  } catch (e) {
    return { error: e instanceof UploadError ? e.message : "تعذّر رفع الملف" };
  }
  revalidateSale(sale.id);
  return { ok: true, message: "تم رفع الملف" };
}

export async function deleteAttachment(form: FormData) {
  const user = await requireAgency(FINANCE);
  const a = await prisma.saleAttachment.findFirst({
    where: { id: String(form.get("id")), agencyId: user.agencyId, sale: { lockedAt: null } },
    select: { id: true, saleId: true, url: true },
  });
  if (!a) return;
  await prisma.saleAttachment.delete({ where: { id: a.id } });
  await removeFile(a.url);
  revalidateSale(a.saleId);
}
