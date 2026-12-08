import "server-only";
import type { BaseMode, Prisma, SplitRole } from "@prisma/client";
import { prisma } from "./db";
import { checkSplitEdits, computeTotals, commissionErrorLabel, expectedDevCommission } from "./commission";
import { num, round2 } from "./money";
import { normalizePhone } from "./format";
import { removeFile } from "./files";

type Tx = Prisma.TransactionClient;

export interface SaleSplitInput {
  id: string | null; // existing split → kept in place (its payments survive the edit)
  userId: string | null;
  recipientName: string | null; // OWNER_CASHBACK only (legacy free-text rows are kept by id)
  role: SplitRole;
  baseMode: BaseMode;
  percentage: number;
  amountOverride: number | null;
}

export interface SaleInput {
  customerId: string | null;
  newCustomer: { name: string; phone: string; email: string | null; address: string | null; nationalIdNo: string | null; notes: string | null } | null;
  projectId: string | null;
  unitId: string | null;
  newUnit: { code: string; propertyTypeAr: string | null; floor: number | null; areaSize: number | null; priceIqd: number | null } | null;
  saleDate: string | null; // YYYY-MM-DD
  bookingPaymentDate: string | null;
  contractDate: string | null;
  totalPriceIqd: number;
  fxRateIqdPerUsd: number;
  commissionPct: number;
  commissionIqdOverride: number | null;
  adminFeePct: number;
  adminFeeIqdOverride: number | null;
  topupPct: number;
  topupIqdOverride: number | null;
  topupAffectsPool: boolean;
  topupName: string | null;
  kickbackPct: number;
  kickbackIqdOverride: number | null;
  kickbackName: string | null;
  notes: string | null;
  splits: SaleSplitInput[];
}

type SaveResult = { id: string } | { error: string };

/** Thrown inside a transaction to roll it back with an Arabic message. */
class SaleError extends Error {}

export const splitEditLabel = {
  split_has_payments: "لا يمكن حذف حصة عليها دفعات. احذف دفعاتها أولاً.",
  split_below_paid: "لا يمكن تخفيض حصة إلى أقل مما دُفع لها",
} as const;

/** Roles that can receive commission as a person record (no seekers or platform admins). */
export const RECIPIENT_ROLES = ["AGENCY_OWNER", "MANAGER", "ACCOUNTANT", "AGENT", "RENTAL_AGENT", "PARTNER", "REFERRAL", "EXTERNAL"] as const;

/**
 * Next sale ref, issued inside the caller's transaction from Agency.saleSeq + saleRefPrefix,
 * so two sales confirmed at once never share a number. Skips numbers already used by older
 * refs (sales created before the counter existed).
 */
export async function nextSaleRef(tx: Tx, agencyId: string): Promise<string> {
  for (let i = 0; i < 500; i++) {
    const a = await tx.agency.update({ where: { id: agencyId }, data: { saleSeq: { increment: 1 } }, select: { saleSeq: true, saleRefPrefix: true } });
    const ref = `${a.saleRefPrefix}-${a.saleSeq}`;
    if (!(await tx.sale.findFirst({ where: { agencyId, refNo: ref }, select: { id: true } }))) return ref;
  }
  throw new SaleError("تعذّر إصدار رقم مرجعي للبيع");
}

/**
 * Create or update a sale. Totals are always recomputed here from the inputs (the client
 * preview is never trusted). `confirm` turns a DRAFT into a CONFIRMED sale with a ref number.
 */
export async function saveSale(
  agencyId: string,
  actorId: string,
  input: SaleInput,
  opts: { id?: string; confirm?: boolean } = {},
): Promise<SaveResult> {
  const existing = opts.id
    ? await prisma.sale.findFirst({
        where: { id: opts.id, agencyId },
        include: { splits: { include: { payments: { select: { amountIqd: true } } } } },
      })
    : null;
  if (opts.id && !existing) return { error: "البيع غير موجود" };
  if (existing?.lockedAt) return { error: "البيع مقفل. اطلب من المالك فتح القفل قبل التعديل." };

  const willBeConfirmed = !existing || existing.status === "CONFIRMED" || !!opts.confirm;

  // Ownership checks: every referenced id must belong to this agency.
  if (input.customerId) {
    const customer = await prisma.client.findFirst({ where: { id: input.customerId, agencyId }, select: { id: true } });
    if (!customer) return { error: "العميل غير موجود" };
  } else if (input.newCustomer) {
    if (!input.newCustomer.name.trim()) return { error: "اسم المشتري مطلوب" };
    const phone = normalizePhone(input.newCustomer.phone);
    if (!phone) return { error: "رقم هاتف المشتري غير صالح" };
    const dup = await prisma.client.findFirst({ where: { agencyId, phone }, select: { name: true } });
    if (dup) return { error: `هذا الرقم مسجل للعميل «${dup.name}». اختره من القائمة بدلاً من إضافته.` };
    input.newCustomer.phone = phone;
  } else return { error: "اختر المشتري أو أضف عميلاً جديداً" };

  if (input.projectId) {
    const project = await prisma.project.findFirst({ where: { id: input.projectId, agencyId }, select: { id: true } });
    if (!project) return { error: "المشروع غير موجود" };
  } else if (willBeConfirmed) return { error: "اختر المشروع قبل تأكيد البيع" };
  if (input.newUnit) {
    if (!input.projectId) return { error: "اختر المشروع قبل إضافة وحدة" };
    if (!input.newUnit.code.trim()) return { error: "رقم الوحدة مطلوب" };
    const dup = await prisma.unit.findFirst({ where: { projectId: input.projectId, code: input.newUnit.code.trim() }, select: { id: true } });
    if (dup) return { error: "رقم الوحدة موجود في هذا المشروع، اختره من القائمة" };
  } else if (input.unitId) {
    const unit = await prisma.unit.findFirst({ where: { id: input.unitId, projectId: input.projectId ?? "-", project: { agencyId } }, select: { id: true } });
    if (!unit) return { error: "الوحدة لا تتبع المشروع المختار" };
  }
  if (willBeConfirmed && !(input.totalPriceIqd > 0)) return { error: "أدخل سعر البيع" };
  if (!(input.fxRateIqdPerUsd > 0)) return { error: "سعر الصرف غير صالح" };
  const hasKickback = input.kickbackPct > 0 || (input.kickbackIqdOverride ?? 0) > 0;
  const hasTopup = input.topupPct > 0 || (input.topupIqdOverride ?? 0) > 0;
  if (hasKickback && !input.kickbackName?.trim()) return { error: "اكتب اسم مستلم العمولة الخارجية" };
  if (hasTopup && !input.topupAffectsPool && !input.topupName?.trim()) return { error: "اكتب اسم مستلم تعزيز المطوّر، أو أضفه إلى صافي العمولة" };

  // Recipients: a person record for every role except cashback (free text). Older free-text
  // rows stay readable and may be kept as they are, but no new free-text recipients.
  const oldById = new Map((existing?.splits ?? []).map((s) => [s.id, s]));
  if (input.splits.some((s) => s.id && !oldById.has(s.id))) return { error: "إحدى الحصص لا تتبع هذا البيع" };
  const splits = input.splits.map((s) => {
    if (s.role === "OWNER_CASHBACK") return { ...s, userId: null, recipientName: s.recipientName?.trim() || null };
    const old = s.id ? oldById.get(s.id) : undefined;
    const legacy = !s.userId && old && !old.userId && old.recipientName ? old.recipientName : null;
    return { ...s, recipientName: legacy };
  });
  if (splits.some((s) => (s.role === "OWNER_CASHBACK" ? !s.recipientName : !s.userId && !s.recipientName)))
    return { error: "كل حصة تحتاج مستفيداً: اختر شخصاً من الفريق، أو اكتب اسم مستلم الكاش باك" };
  const userIds = [...new Set(splits.map((s) => s.userId).filter(Boolean))] as string[];
  if (userIds.length) {
    const n = await prisma.user.count({ where: { id: { in: userIds }, agencyId, role: { in: [...RECIPIENT_ROLES] } } });
    if (n !== userIds.length) return { error: "أحد المستفيدين ليس من أشخاص الشركة" };
  }

  const t = computeTotals({
    totalPriceIqd: input.totalPriceIqd,
    commissionPct: input.commissionPct,
    commissionIqdOverride: input.commissionIqdOverride,
    adminFeePct: input.adminFeePct,
    adminFeeIqdOverride: input.adminFeeIqdOverride,
    topupPct: input.topupPct,
    topupIqdOverride: input.topupIqdOverride,
    topupAffectsPool: input.topupAffectsPool,
    kickbackPct: input.kickbackPct,
    kickbackIqdOverride: input.kickbackIqdOverride,
    splits,
  });
  if (t.error) return { error: commissionErrorLabel[t.error] };
  const computed = t.splits as ((typeof t.splits)[number] & { id: string | null })[];

  const rule = checkSplitEdits(
    (existing?.splits ?? []).map((s) => ({ id: s.id, paidIqd: round2(s.payments.reduce((a, p) => a + num(p.amountIqd), 0)) })),
    computed,
  );
  if (rule) {
    const old = oldById.get(rule.id);
    const who = old?.recipientName ?? (old?.userId ? (await prisma.user.findUnique({ where: { id: old.userId }, select: { name: true } }))?.name : "") ?? "";
    return { error: `${splitEditLabel[rule.error]} (${who}: مدفوع ${rule.paidIqd.toLocaleString("en-US")} د.ع)` };
  }

  const data = {
    projectId: input.projectId,
    saleDate: input.saleDate ? new Date(input.saleDate) : null,
    bookingPaymentDate: input.bookingPaymentDate ? new Date(input.bookingPaymentDate) : null,
    contractDate: input.contractDate ? new Date(input.contractDate) : null,
    totalPriceIqd: input.totalPriceIqd,
    fxRateIqdPerUsd: input.fxRateIqdPerUsd,
    commissionPct: t.commissionPct,
    commissionIqd: t.commissionIqd,
    adminFeePct: t.adminFeePct,
    adminFeeIqd: t.adminFeeIqd,
    topupPct: t.topupPct,
    topupIqd: t.topupIqd,
    topupAffectsPool: hasTopup && input.topupAffectsPool,
    topupName: hasTopup ? input.topupName?.trim() || null : null,
    kickbackPct: t.kickbackPct,
    kickbackIqd: t.kickbackIqd,
    kickbackName: hasKickback ? input.kickbackName?.trim() || null : null,
    netCommissionIqd: t.netCommissionIqd,
    companyShareIqd: t.companyShareIqd,
    notes: input.notes?.trim() || null,
  };
  const confirming = !existing || (existing.status === "DRAFT" && !!opts.confirm);

  try {
    const id = await prisma.$transaction(async (tx) => {
      const customerId =
        input.customerId ??
        (await tx.client.create({
          data: {
            agencyId,
            name: input.newCustomer!.name.trim(),
            phone: input.newCustomer!.phone,
            email: input.newCustomer!.email?.trim() || null,
            address: input.newCustomer!.address?.trim() || null,
            nationalIdNo: input.newCustomer!.nationalIdNo?.trim() || null,
            notes: input.newCustomer!.notes?.trim() || null,
            createdById: actorId,
          },
        })).id;
      const unitId = input.newUnit
        ? (await tx.unit.create({
            data: {
              projectId: input.projectId!,
              code: input.newUnit.code.trim(),
              propertyTypeAr: input.newUnit.propertyTypeAr?.trim() || null,
              floor: input.newUnit.floor ?? 0,
              areaSize: Math.round(input.newUnit.areaSize ?? 0),
              priceIqd: BigInt(Math.round(input.newUnit.priceIqd ?? input.totalPriceIqd)),
            },
          })).id
        : input.unitId;
      const refNo = confirming ? await nextSaleRef(tx, agencyId) : undefined;
      const sale = existing
        ? await tx.sale.update({
            where: { id: existing.id },
            data: { ...data, customerId, unitId, ...(confirming ? { status: "CONFIRMED" as const, refNo } : {}) },
          })
        : await tx.sale.create({ data: { ...data, customerId, unitId, agencyId, status: "CONFIRMED", refNo, createdById: actorId } });
      await writeSplits(tx, agencyId, sale.id, computed);
      await syncUnits(tx, [existing?.unitId, unitId]);
      if (confirming && existing) await tx.notification.deleteMany({ where: { entityType: "sale", entityId: existing.id, type: "DRAFT_SALE" } });
      await syncSaleMoney(tx, sale.id);
      return sale.id;
    });
    return { id };
  } catch (e) {
    if (e instanceof SaleError) return { error: e.message };
    throw e;
  }
}

/** Rows sent back with their id are updated in place, new rows created, missing unpaid rows deleted. */
async function writeSplits(tx: Tx, agencyId: string, saleId: string, computed: { id: string | null; userId?: string | null; recipientName?: string | null; role: SplitRole; baseMode: BaseMode; position: number; percentage: number; baseIqd: number; amountIqd: number }[]) {
  const keep = computed.filter((s) => s.id).map((s) => s.id!);
  // Paid rows are protected by checkSplitEdits before we get here; the filter is a second guard.
  await tx.commissionSplit.deleteMany({ where: { saleId, agencyId, id: { notIn: keep }, payments: { none: {} } } });
  for (const s of computed) {
    const data = {
      userId: s.userId ?? null,
      recipientName: s.recipientName ?? null,
      role: s.role,
      baseMode: s.baseMode,
      position: s.position,
      percentage: s.percentage,
      baseIqd: s.baseIqd,
      amountIqd: s.amountIqd,
    };
    if (s.id) await tx.commissionSplit.update({ where: { id: s.id }, data });
    else await tx.commissionSplit.create({ data: { ...data, agencyId, saleId } });
  }
}

/** Unit.status follows confirmed sales: SOLD while one points at it, else back to AVAILABLE. */
export async function syncUnits(tx: Tx, unitIds: (string | null | undefined)[]) {
  for (const id of new Set(unitIds.filter(Boolean) as string[])) {
    const sold = await tx.sale.count({ where: { unitId: id, status: "CONFIRMED" } });
    const unit = await tx.unit.findUnique({ where: { id }, select: { status: true } });
    if (!unit) continue;
    if (sold && unit.status !== "SOLD") await tx.unit.update({ where: { id }, data: { status: "SOLD" } });
    if (!sold && unit.status === "SOLD") await tx.unit.update({ where: { id }, data: { status: "AVAILABLE" } });
  }
}

/** Confirm a draft as stored ("تأكيد الآن"): same checks as the form, numbers recomputed by the engine. */
export async function confirmDraft(agencyId: string, actorId: string, saleId: string): Promise<SaveResult> {
  const s = await prisma.sale.findFirst({ where: { id: saleId, agencyId }, include: { splits: { orderBy: { position: "asc" } } } });
  if (!s) return { error: "البيع غير موجود" };
  if (s.status !== "DRAFT") return { error: "البيع مؤكد مسبقاً" };
  // Typed amounts were stored as recomputed %; feeding the stored amounts back reproduces them exactly.
  return saveSale(
    agencyId,
    actorId,
    {
      customerId: s.customerId,
      newCustomer: null,
      projectId: s.projectId,
      unitId: s.unitId,
      newUnit: null,
      saleDate: s.saleDate?.toISOString().slice(0, 10) ?? new Date().toISOString().slice(0, 10),
      bookingPaymentDate: s.bookingPaymentDate?.toISOString().slice(0, 10) ?? null,
      contractDate: s.contractDate?.toISOString().slice(0, 10) ?? null,
      totalPriceIqd: num(s.totalPriceIqd),
      fxRateIqdPerUsd: num(s.fxRateIqdPerUsd),
      commissionPct: num(s.commissionPct),
      commissionIqdOverride: num(s.commissionIqd),
      adminFeePct: num(s.adminFeePct),
      adminFeeIqdOverride: num(s.adminFeeIqd),
      topupPct: num(s.topupPct),
      topupIqdOverride: num(s.topupIqd),
      topupAffectsPool: s.topupAffectsPool,
      topupName: s.topupName,
      kickbackPct: num(s.kickbackPct),
      kickbackIqdOverride: num(s.kickbackIqd),
      kickbackName: s.kickbackName,
      notes: s.notes,
      splits: s.splits.map((x) => ({ id: x.id, userId: x.userId, recipientName: x.recipientName, role: x.role, baseMode: x.baseMode, percentage: num(x.percentage), amountOverride: num(x.amountIqd) })),
    },
    { id: s.id, confirm: true },
  );
}

/** Delete a DRAFT sale with its files and notifications. Confirmed sales are never deleted. */
export async function deleteDraft(agencyId: string, saleId: string): Promise<{ ok: true } | { error: string }> {
  const s = await prisma.sale.findFirst({
    where: { id: saleId, agencyId },
    select: { status: true, attachments: { select: { url: true } }, splits: { select: { receiptFile: true } } },
  });
  if (!s) return { error: "البيع غير موجود" };
  if (s.status !== "DRAFT") return { error: "يمكن حذف المسودات فقط" };
  await prisma.$transaction([
    prisma.notification.deleteMany({ where: { agencyId, entityType: "sale", entityId: saleId } }),
    prisma.sale.delete({ where: { id: saleId } }),
  ]);
  for (const url of [...s.attachments.map((a) => a.url), ...s.splits.map((x) => x.receiptFile)]) await removeFile(url);
  return { ok: true };
}

/** Re-number a split's payments / a sale's dev receipts 1..N by date. */
export async function resequence(tx: Tx, kind: "payment" | "receipt", parentId: string) {
  const rows =
    kind === "payment"
      ? await tx.splitPayment.findMany({ where: { splitId: parentId }, orderBy: [{ paidOn: "asc" }, { createdAt: "asc" }], select: { id: true, seq: true } })
      : await tx.commissionReceipt.findMany({ where: { saleId: parentId }, orderBy: [{ receivedOn: "asc" }, { createdAt: "asc" }], select: { id: true, seq: true } });
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].seq === i + 1) continue;
    if (kind === "payment") await tx.splitPayment.update({ where: { id: rows[i].id }, data: { seq: i + 1 } });
    else await tx.commissionReceipt.update({ where: { id: rows[i].id }, data: { seq: i + 1 } });
  }
}

/** Derive dev-commission / top-up / kickback statuses and each split's paidAt from the money moved. */
export async function syncSaleMoney(tx: Tx, saleId: string) {
  const sale = await tx.sale.findUnique({
    where: { id: saleId },
    include: { receipts: { select: { amountIqd: true } }, splits: { include: { payments: { select: { amountIqd: true, paidOn: true } } } } },
  });
  if (!sale) return;
  const expected = expectedDevCommission(num(sale.commissionIqd), num(sale.adminFeeIqd));
  const received = round2(sale.receipts.reduce((a, r) => a + num(r.amountIqd), 0));
  const status = (got: number, due: number) => (got <= 0 ? "PENDING" : got >= due - 0.01 ? "RECEIVED" : "PARTIAL") as "PENDING" | "PARTIAL" | "RECEIVED";
  await tx.sale.update({
    where: { id: saleId },
    data: {
      devCommissionStatus: status(received, expected),
      topupStatus: status(num(sale.topupReceivedIqd), num(sale.topupIqd)),
      kickbackStatus: status(num(sale.kickbackPaidIqd), num(sale.kickbackIqd)),
    },
  });
  for (const s of sale.splits) {
    const paid = round2(s.payments.reduce((a, p) => a + num(p.amountIqd), 0));
    const last = s.payments.reduce<Date | null>((d, p) => (!d || p.paidOn > d ? p.paidOn : d), null);
    const paidAt = s.payments.length > 0 && num(s.amountIqd) > 0 && paid >= num(s.amountIqd) - 0.01 ? last : null;
    if (+(s.paidAt ?? 0) !== +(paidAt ?? 0)) await tx.commissionSplit.update({ where: { id: s.id }, data: { paidAt } });
  }
}

/** UTC month window for a YYYY-MM string (DB dates are @db.Date, i.e. UTC midnight). */
export function monthRange(period: string) {
  const start = new Date(`${period}-01T00:00:00Z`);
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
  return { start, end };
}
export const currentPeriod = () => new Date().toISOString().slice(0, 7);
export const validPeriod = (p: unknown) => (typeof p === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(p) ? p : null);
