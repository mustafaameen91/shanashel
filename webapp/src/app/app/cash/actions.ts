"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { FINANCE, MANAGERS, requireAgency } from "@/lib/session";
import { resolveFxRate } from "@/lib/finance";
import { removeFile, saveDocument, UploadError } from "@/lib/files";
import { round2 } from "@/lib/money";
import type { ActionResult } from "@/components/client";

const opt = (v: FormDataEntryValue | null) => (v == null || String(v).trim() === "" ? undefined : String(v).trim());
const digits = (v: FormDataEntryValue | null) => opt(v)?.replace(/[^\d.]/g, "");

const entrySchema = z.object({
  direction: z.enum(["IN", "OUT"]),
  categoryId: z.string().optional(),
  newCategory: z.string().trim().min(2, "اسم التصنيف قصير").max(60).optional(),
  currency: z.enum(["IQD", "USD"]),
  amount: z.coerce.number().positive("أدخل مبلغاً أكبر من صفر").max(1e13, "المبلغ أكبر من المعقول"),
  fxRate: z.coerce.number().positive("سعر الصرف غير صالح").max(100000).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "اختر التاريخ"),
  method: z.enum(["CASH", "ZAINCASH", "FIB", "QI_CARD", "BANK"]),
  counterpartyUserId: z.string().optional(),
  counterpartyName: z.string().trim().max(120).optional(),
  projectId: z.string().optional(),
  description: z.string().trim().max(2000).optional(),
});

function revalidateCash() {
  revalidatePath("/app/cash", "layout");
  revalidatePath("/app");
}

/** Create (finance roles) or edit (managers, like Lintel) a manual cash entry. */
export async function saveCashEntry(_: ActionResult, form: FormData): Promise<ActionResult> {
  const id = opt(form.get("id"));
  const user = await requireAgency(id ? MANAGERS : FINANCE);
  const parsed = entrySchema.safeParse({
    direction: form.get("direction"),
    categoryId: opt(form.get("categoryId")),
    newCategory: opt(form.get("newCategory")),
    currency: form.get("currency") || "IQD",
    amount: digits(form.get("amount")) ?? "",
    fxRate: digits(form.get("fxRate")),
    date: form.get("date"),
    method: form.get("method") || "CASH",
    counterpartyUserId: opt(form.get("counterpartyUserId")),
    counterpartyName: opt(form.get("counterpartyName")),
    projectId: opt(form.get("projectId")),
    description: opt(form.get("description")),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "تحقق من الحقول" };
  const d = parsed.data;
  const a = user.agencyId;

  const existing = id ? await prisma.cashEntry.findFirst({ where: { id, agencyId: a } }) : null;
  if (id && !existing) return { error: "الحركة غير موجودة" };

  // References must belong to this agency.
  let categoryId: string;
  if (d.newCategory) {
    const cat = await prisma.cashCategory.upsert({
      where: { agencyId_direction_name: { agencyId: a, direction: d.direction, name: d.newCategory } },
      create: { agencyId: a, direction: d.direction, name: d.newCategory },
      update: { isActive: true },
    });
    categoryId = cat.id;
  } else {
    const cat = await prisma.cashCategory.findFirst({ where: { id: d.categoryId ?? "-", agencyId: a, direction: d.direction } });
    if (!cat) return { error: "اختر التصنيف" };
    categoryId = cat.id;
  }
  if (d.counterpartyUserId && !(await prisma.user.findFirst({ where: { id: d.counterpartyUserId, agencyId: a }, select: { id: true } })))
    return { error: "الشخص المختار ليس من فريق الشركة" };
  if (d.projectId && !(await prisma.project.findFirst({ where: { id: d.projectId, agencyId: a }, select: { id: true } })))
    return { error: "المشروع غير موجود" };

  const entryDate = new Date(`${d.date}T00:00:00Z`);
  const rate = await resolveFxRate(a, entryDate, d.fxRate);
  if (rate === null) return { error: "لا يوجد سعر صرف مسجّل. أدخل سعر الصرف يدوياً أو أضفه من صفحة أسعار الصرف." };
  const amounts =
    d.currency === "USD"
      ? { amountIqd: round2(d.amount * rate), amountUsd: round2(d.amount) }
      : { amountIqd: round2(d.amount), amountUsd: round2(d.amount / rate) };

  // Receipt: optional new file (replaces the old one) or explicit removal.
  const file = form.get("receipt");
  let receipt: { receiptFile: string | null; receiptMime: string | null } | undefined;
  if (file instanceof File && file.size > 0) {
    try {
      const saved = await saveDocument(file, { visibility: "private", agencyId: a, folder: "cash" });
      receipt = { receiptFile: saved.url, receiptMime: saved.mime };
    } catch (e) {
      if (e instanceof UploadError) return { error: e.message };
      throw e;
    }
  } else if (form.get("removeReceipt") === "1") {
    receipt = { receiptFile: null, receiptMime: null };
  }

  const data = {
    direction: d.direction,
    categoryId,
    entryDate,
    enteredCurrency: d.currency,
    ...amounts,
    fxRateIqdPerUsd: rate,
    // A team member wins over free text; free text only when no member is picked.
    counterpartyUserId: d.counterpartyUserId ?? null,
    counterpartyName: d.counterpartyUserId ? null : d.counterpartyName ?? null,
    projectId: d.projectId ?? null,
    method: d.method,
    description: d.description ?? null,
    ...receipt,
  };

  if (existing) {
    await prisma.cashEntry.update({ where: { id: existing.id }, data });
    if (receipt && existing.receiptFile !== receipt.receiptFile) await removeFile(existing.receiptFile);
  } else {
    await prisma.cashEntry.create({ data: { ...data, agencyId: a, createdById: user.id } });
  }
  revalidateCash();
  return { ok: true, message: existing ? "تم حفظ التعديل" : d.direction === "IN" ? "تم تسجيل القبض" : "تم تسجيل الصرف" };
}

export async function deleteCashEntry(form: FormData) {
  const user = await requireAgency(MANAGERS);
  const e = await prisma.cashEntry.findFirst({ where: { id: String(form.get("id")), agencyId: user.agencyId } });
  if (!e) return;
  await prisma.cashEntry.delete({ where: { id: e.id } });
  await removeFile(e.receiptFile);
  revalidateCash();
}

export async function deleteCashReceipt(form: FormData) {
  const user = await requireAgency(MANAGERS);
  const e = await prisma.cashEntry.findFirst({ where: { id: String(form.get("id")), agencyId: user.agencyId } });
  if (!e?.receiptFile) return;
  await prisma.cashEntry.update({ where: { id: e.id }, data: { receiptFile: null, receiptMime: null } });
  await removeFile(e.receiptFile);
  revalidateCash();
}
