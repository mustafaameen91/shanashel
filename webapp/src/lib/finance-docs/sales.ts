import "server-only";
import { prisma } from "@/lib/db";
import { num, round2 } from "@/lib/money";
import { baseModeLabel, moneyStatusLabel, payMethodLabel, splitRoleLabel } from "@/lib/labels";
import { dataUri, esc, iqdWords, pDate, pIqd, pPct, pUsd } from "./shared";

/**
 * Sale PDFs (CONFIRMED sales only), ported from Lintel documents.ts:
 *   invoiceBody  فاتورة عمولة: calculation, flow, distribution table, signatures
 *   receiptBody  إيصال بيع: parties, money, splits status, extras, dev receipts, attachment thumbnails
 *   voucherBody  سند صرف عمولة: one installment paid to a recipient, amount in words, history
 * Each returns { body, css, meta } for docPage().
 */

const SLOT_LABELS = ["العقد", "هوية المشتري", "وصل العربون", "وصل الدفعة", "سند الاستلام", "أخرى"];

export async function loadSaleDoc(agencyId: string, id: string) {
  const sale = await prisma.sale.findFirst({
    where: { id, agencyId, status: "CONFIRMED" },
    include: {
      project: { select: { nameAr: true, developer: { select: { name: true } } } },
      unit: true,
      customer: true,
      splits: { orderBy: { position: "asc" }, include: { user: { select: { name: true } }, payments: { select: { amountIqd: true } } } },
      receipts: { orderBy: { seq: "asc" } },
      attachments: { orderBy: { slot: "asc" } },
    },
  });
  return sale;
}
type SaleDoc = NonNullable<Awaited<ReturnType<typeof loadSaleDoc>>>;

const rows = (pairs: ([string, string | null | undefined] | null)[]) =>
  pairs
    .filter((p): p is [string, string] => !!p && !!p[1] && p[1] !== "-")
    .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`)
    .join("");
const n = (s: string) => `<span class="num">${s}</span>`;
const recipient = (x: { user: { name: string } | null; recipientName: string | null }) => x.user?.name ?? x.recipientName ?? "-";

function partiesHtml(s: SaleDoc) {
  const name = (r: string) => s.splits.filter((x) => x.role === r).map(recipient).join("، ");
  return `
  <div class="grid">
    <div class="box"><h3>المشتري</h3><dl>${rows([
      ["الاسم", esc(s.customer.name)],
      ["الهاتف", n(esc(s.customer.phone.replace(/^\+964/, "0")))],
      ["البريد", esc(s.customer.email)],
      ["العنوان", esc(s.customer.address)],
      ["رقم الهوية", s.customer.nationalIdNo ? n(esc(s.customer.nationalIdNo)) : null],
    ])}</dl></div>
    <div class="box"><h3>العقار</h3><dl>${rows([
      ["المطوّر", esc(s.project?.developer.name)],
      ["المشروع", esc(s.project?.nameAr)],
      ["الوحدة", s.unit ? n(esc(s.unit.code)) : null],
      ["النوع", esc(s.unit?.propertyTypeAr)],
      ["الطابق", s.unit ? n(String(s.unit.floor)) : null],
      ["المساحة", s.unit?.areaSize ? n(`${s.unit.areaSize} م²`) : null],
    ])}</dl></div>
    <div class="box"><h3>التواريخ</h3><dl>${rows([
      ["تاريخ البيع", n(pDate(s.saleDate))],
      ["دفعة الحجز", s.bookingPaymentDate ? n(pDate(s.bookingPaymentDate)) : null],
      ["توقيع العقد", s.contractDate ? n(pDate(s.contractDate)) : null],
    ])}</dl></div>
    <div class="box"><h3>فريق البيع</h3><dl>${
      rows([
        ["الوكيل", esc(name("AGENT"))],
        ["المدير", esc(name("MANAGER"))],
        ["قائد الفريق", esc(name("TEAM_LEADER"))],
        ["المُحيل", esc(name("REFERRAL"))],
        ["الشريك", esc(name("PARTNER"))],
      ]) || '<dd class="muted">-</dd>'
    }</dl></div>
  </div>`;
}

// ── Commission invoice ─────────────────────────────────────────────────────

export const INVOICE_CSS = `
  .flow { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 6px; margin: 4px 0 10px; }
  .fbox { border: 1px solid var(--color-line); border-radius: 10px; padding: 6px 12px; text-align: center; font-size: 9pt; min-width: 96px; }
  .fbox b { display: block; font-size: 10pt; }
  .fbox.minus { color: var(--color-flag); }
  .fbox.plus { color: var(--color-gain); }
  .fbox.pool { background: var(--color-petrol); color: #fff; border-color: var(--color-petrol); }
  .arrow { color: var(--color-slate); font-size: 12pt; }
  .leaves { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 8px; }
  .leaf { border: 1px solid var(--color-line); border-top: 3px solid var(--color-petrol); border-radius: 8px; padding: 6px 8px; text-align: center; font-size: 9pt; }
  .leaf small { display: block; color: var(--color-slate); }
  .leaf b { display: block; margin-top: 2px; }
  .leaf.company { border-top-color: var(--color-petrolDeep); background: var(--color-paper); }
`;

export function invoiceBody(s: SaleDoc) {
  const price = num(s.totalPriceIqd);
  const commission = num(s.commissionIqd);
  const adminFee = num(s.adminFeeIqd);
  const topup = num(s.topupIqd);
  const kickback = num(s.kickbackIqd);
  const net = num(s.netCommissionIqd);
  const rate = num(s.fxRateIqdPerUsd);
  const usd = (v: number) => (rate > 0 ? pUsd(v / rate) : "-");
  const distributed = round2(s.splits.reduce((a, x) => a + num(x.amountIqd), 0));
  const company = round2(net - distributed);

  const calc = [
    `<tr><td>سعر البيع الإجمالي</td><td class="n">${pIqd(price)}</td></tr>`,
    `<tr><td>العمولة (${pPct(s.commissionPct)} من سعر البيع)</td><td class="n">${pIqd(commission)}</td></tr>`,
  ];
  if (adminFee > 0) calc.push(`<tr><td>ناقص الرسوم الإدارية (${pPct(s.adminFeePct)} من العمولة)</td><td class="n neg">${pIqd(adminFee, "−")}</td></tr>`);
  if (topup > 0 && s.topupAffectsPool) calc.push(`<tr><td>زائد تعزيز المطوّر (${pPct(s.topupPct)} من سعر البيع)</td><td class="n">${pIqd(topup, "+")}</td></tr>`);
  if (kickback > 0) calc.push(`<tr><td>ناقص العمولة الخارجية (${pPct(s.kickbackPct)} من العمولة) لـ ${esc(s.kickbackName) || "-"}</td><td class="n neg">${pIqd(kickback, "−")}</td></tr>`);
  calc.push(`<tr class="total"><td>صافي العمولة القابلة للتوزيع</td><td class="n">${pIqd(net)}<div class="muted" style="font-weight:500">${usd(net)}</div></td></tr>`);

  const dist = s.splits.map((x) => {
    const basis = x.role === "OWNER_CASHBACK" ? `كاش باك للمشتري، ${pPct(x.percentage)}` : `${pPct(x.percentage)} ${baseModeLabel[x.baseMode]} (${pIqd(x.baseIqd)})`;
    return `<tr><td class="num">${x.position}</td><td>${esc(recipient(x))}</td><td>${splitRoleLabel[x.role]}</td><td>${basis}</td><td class="n">${pIqd(x.amountIqd)}</td><td class="n">${usd(num(x.amountIqd))}</td></tr>`;
  });
  if (topup > 0 && !s.topupAffectsPool)
    dist.push(`<tr><td>-</td><td>${esc(s.topupName) || "-"}</td><td>تعزيز منفصل</td><td>${pPct(s.topupPct)} من سعر البيع</td><td class="n">${pIqd(topup)}</td><td class="n">${usd(topup)}</td></tr>`);

  const flow = [
    `<div class="fbox"><div>العمولة</div><b class="num">${pIqd(commission)}</b></div>`,
    adminFee > 0 ? `<div class="fbox minus"><div>رسوم إدارية</div><b class="num">${pIqd(adminFee, "−")}</b></div>` : "",
    topup > 0 && s.topupAffectsPool ? `<div class="fbox plus"><div>تعزيز</div><b class="num">${pIqd(topup, "+")}</b></div>` : "",
    kickback > 0 ? `<div class="fbox minus"><div>عمولة خارجية</div><b class="num">${pIqd(kickback, "−")}</b></div>` : "",
    `<div class="fbox pool"><div>صافي التوزيع</div><b class="num">${pIqd(net)}</b></div>`,
  ].filter(Boolean).join('<span class="arrow">←</span>');
  const leaves = [
    ...s.splits.map((x) => `<div class="leaf"><div>${esc(recipient(x))}</div><small>${splitRoleLabel[x.role]}</small><b class="num">${pIqd(x.amountIqd)}</b></div>`),
    `<div class="leaf company"><div>حصة الشركة</div><small>المتبقي</small><b class="num ${company < 0 ? "neg" : ""}">${pIqd(company)}</b></div>`,
  ].join("");

  return `
  <h2>حساب العمولة</h2>
  <table><tbody>${calc.join("")}</tbody></table>
  <p class="muted" style="font-size:8.5pt;margin-top:6px">سعر الصرف: <span class="num">${rate.toLocaleString("en-US")}</span> د.ع لكل دولار</p>

  <h2>مسار التوزيع</h2>
  <div class="flow">${flow}</div>
  <div class="leaves">${leaves}</div>

  <h2>توزيع العمولة</h2>
  <table>
    <thead><tr><th>#</th><th>المستفيد</th><th>الدور</th><th>الأساس</th><th class="n">المبلغ</th><th class="n">بالدولار</th></tr></thead>
    <tbody>
      ${dist.join("") || '<tr><td colspan="6" class="muted" style="text-align:center">لا توجد حصص</td></tr>'}
      <tr class="total"><td colspan="4">مجموع الحصص</td><td class="n">${pIqd(distributed)}</td><td class="n">${usd(distributed)}</td></tr>
      <tr class="total"><td colspan="4">المتبقي للشركة</td><td class="n ${company < 0 ? "neg" : ""}">${pIqd(company)}</td><td class="n">${usd(company)}</td></tr>
    </tbody>
  </table>

  <div class="page-break"></div>
  <h2>تفاصيل البيع</h2>
  ${partiesHtml(s)}
  ${s.notes ? `<div class="box" style="margin-top:10px"><h3>ملاحظات</h3>${esc(s.notes)}</div>` : ""}
  <div class="sign"><div>توقيع المحاسب</div><div>توقيع المدير</div><div>ختم الشركة</div></div>`;
}

// ── Sale receipt ───────────────────────────────────────────────────────────

export const RECEIPT_CSS = `
  .photos { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .photo { margin: 0; border: 1px solid var(--color-line); border-radius: 8px; overflow: hidden; break-inside: avoid; }
  .photo img { width: 100%; height: 200px; object-fit: cover; display: block; }
  .photo figcaption { padding: 4px 8px; font-size: 8pt; color: var(--color-slate); }
`;

export async function receiptBody(s: SaleDoc) {
  const rate = num(s.fxRateIqdPerUsd);
  const received = round2(s.receipts.reduce((a, r) => a + num(r.amountIqd), 0));
  const splitsHtml = s.splits
    .map((x) => {
      const paid = round2(x.payments.reduce((a, p) => a + num(p.amountIqd), 0));
      const total = num(x.amountIqd);
      const pill =
        total > 0 && paid + 0.01 >= total
          ? `<span class="pill ok">مدفوعة <span class="num">${pDate(x.paidAt)}</span></span>`
          : paid > 0
            ? `<span class="pill info">مدفوع ${pIqd(paid)}</span>`
            : '<span class="pill warn">مستحقة</span>';
      return `<tr><td class="num">${x.position}</td><td>${esc(recipient(x))}</td><td>${splitRoleLabel[x.role]}</td><td>${baseModeLabel[x.baseMode]}</td><td class="n">${pPct(x.percentage)}</td><td class="n">${pIqd(total)}</td><td>${pill}</td></tr>`;
    })
    .join("");

  const extras: string[] = [];
  if (num(s.topupIqd) > 0)
    extras.push(
      `<tr><td>تعزيز المطوّر</td><td class="n">${pPct(s.topupPct)}</td><td class="n">${pIqd(s.topupIqd)}</td><td>${s.topupAffectsPool ? "يُضاف إلى الصافي" : `منفصل إلى ${esc(s.topupName) || "-"}`}</td><td>${moneyStatusLabel[s.topupStatus]}</td><td class="n">${pIqd(s.topupReceivedIqd ?? 0)}</td><td class="num">${pDate(s.topupReceivedOn)}</td></tr>`,
    );
  if (num(s.kickbackIqd) > 0)
    extras.push(
      `<tr><td>عمولة خارجية</td><td class="n">${pPct(s.kickbackPct)}</td><td class="n">${pIqd(s.kickbackIqd)}</td><td>${esc(s.kickbackName) || "-"}</td><td>${{ PENDING: "لم تُدفع", PARTIAL: "مدفوعة جزئياً", RECEIVED: "مدفوعة" }[s.kickbackStatus]}</td><td class="n">${pIqd(s.kickbackPaidIqd ?? 0)}</td><td class="num">${pDate(s.kickbackPaidOn)}</td></tr>`,
    );

  const receiptsHtml = s.receipts
    .map((r) => `<tr><td class="num">${r.seq}</td><td class="num">${pDate(r.receivedOn)}</td><td>${payMethodLabel[r.method]}</td><td class="n">${pIqd(r.amountIqd)}</td><td>${esc(r.notes)}</td></tr>`)
    .join("");

  const photos: string[] = [];
  const others: string[] = [];
  for (const a of s.attachments) {
    const label = `${SLOT_LABELS[a.slot - 1] ?? "مرفق"}: ${esc(a.originalName)}`;
    const uri = a.mimeType.startsWith("image/") ? await dataUri(a.url) : null;
    if (uri) photos.push(`<figure class="photo"><img src="${uri}" alt="" /><figcaption>${label}</figcaption></figure>`);
    else others.push(label);
  }

  return `
  ${partiesHtml(s)}
  <h2>الأرقام المالية</h2>
  <div class="box"><dl style="grid-template-columns: auto 1fr auto 1fr">${rows([
    ["سعر البيع", `<b class="num">${pIqd(s.totalPriceIqd)}</b>`],
    ["سعر الصرف", n(rate.toLocaleString("en-US"))],
    ["نسبة العمولة", n(pPct(s.commissionPct))],
    ["العمولة", n(pIqd(s.commissionIqd))],
    ["الرسوم الإدارية", n(pIqd(s.adminFeeIqd))],
    ["صافي العمولة", `<b class="num">${pIqd(s.netCommissionIqd)}</b> <span class="muted num">${rate > 0 ? pUsd(num(s.netCommissionIqd) / rate) : ""}</span>`],
    ["عمولة المطوّر", moneyStatusLabel[s.devCommissionStatus]],
    ["المستلم من المطوّر", n(pIqd(received))],
  ])}</dl></div>

  <h2>توزيع العمولة</h2>
  <table><thead><tr><th>#</th><th>المستفيد</th><th>الدور</th><th>الأساس</th><th class="n">%</th><th class="n">المبلغ</th><th>الحالة</th></tr></thead>
  <tbody>${splitsHtml || '<tr><td colspan="7" class="muted" style="text-align:center">لا توجد حصص</td></tr>'}</tbody></table>

  ${extras.length ? `<h2>التعزيز والعمولة الخارجية</h2><table><thead><tr><th>النوع</th><th class="n">النسبة</th><th class="n">القيمة</th><th>المستلم / المعالجة</th><th>الحالة</th><th class="n">المبلغ المتحرك</th><th>التاريخ</th></tr></thead><tbody>${extras.join("")}</tbody></table>` : ""}
  ${receiptsHtml ? `<h2>دفعات المطوّر المستلمة</h2><table><thead><tr><th>#</th><th>التاريخ</th><th>الطريقة</th><th class="n">المبلغ</th><th>ملاحظات</th></tr></thead><tbody>${receiptsHtml}</tbody></table>` : ""}
  ${photos.length || others.length ? `<h2>المرفقات</h2>${photos.length ? `<div class="photos">${photos.join("")}</div>` : ""}${others.length ? `<ul class="muted">${others.map((p) => `<li>${p}</li>`).join("")}</ul>` : ""}` : ""}
  <div class="sign"><div>توقيع المشتري</div><div>توقيع المحاسب</div><div>ختم الشركة</div></div>`;
}

// ── Installment payment voucher (سند صرف عمولة) ────────────────────────────

export const VOUCHER_CSS = `
  .amount { margin: 18px 0; border: 1.5px solid var(--color-petrol); border-radius: 14px; padding: 18px; text-align: center; background: var(--color-paper); }
  .amount .lbl { color: var(--color-slate); }
  .amount .iqd { font-family: "Readex Pro"; font-size: 24pt; font-weight: 700; color: var(--color-petrol); }
  .amount .words { margin-top: 6px; font-weight: 600; }
  tr.hl td { background: var(--color-paper); font-weight: 600; }
`;

export async function loadVoucher(agencyId: string, saleId: string, paymentId: string) {
  return prisma.splitPayment.findFirst({
    where: { id: paymentId, agencyId, split: { saleId, sale: { status: "CONFIRMED" } } },
    include: {
      split: {
        include: {
          user: { select: { name: true } },
          payments: { orderBy: [{ seq: "asc" }, { paidOn: "asc" }] },
          sale: {
            include: {
              project: { select: { nameAr: true, developer: { select: { name: true } } } },
              unit: { select: { code: true } },
              customer: { select: { name: true } },
            },
          },
        },
      },
    },
  });
}
type VoucherDoc = NonNullable<Awaited<ReturnType<typeof loadVoucher>>>;

export async function voucherBody(p: VoucherDoc) {
  const { split } = p;
  const sale = split.sale;
  const rate = num(sale.fxRateIqdPerUsd);
  const who = recipient(split);
  const recorder = p.paidById ? (await prisma.user.findUnique({ where: { id: p.paidById }, select: { name: true } }))?.name : null;
  const total = num(split.amountIqd);
  const idx = split.payments.findIndex((x) => x.id === p.id);
  const paidToDate = round2(split.payments.slice(0, idx + 1).reduce((a, x) => a + num(x.amountIqd), 0));
  const remaining = Math.max(0, round2(total - paidToDate));
  const history = split.payments
    .map((x) => `<tr class="${x.id === p.id ? "hl" : ""}"><td class="num">${x.seq}</td><td class="num">${pDate(x.paidOn)}</td><td>${payMethodLabel[x.method]}</td><td class="n">${pIqd(x.amountIqd)}</td><td>${esc(x.notes)}</td></tr>`)
    .join("");

  return `
    <div class="amount">
      <div class="lbl">استلمتُ أنا <b>${esc(who)}</b> مبلغاً وقدره</div>
      <div class="iqd num">${pIqd(p.amountIqd)}</div>
      ${rate > 0 ? `<div class="muted num">${pUsd(num(p.amountIqd) / rate)}</div>` : ""}
      <div class="words">${iqdWords(num(p.amountIqd))}</div>
      <div class="muted" style="margin-top:4px">عن حصتي من عمولة البيع رقم <span class="num">${esc(sale.refNo)}</span></div>
    </div>
    <div class="grid">
      <div class="box"><h3>الدفعة</h3><dl>${rows([
        ["المستفيد", esc(who)],
        ["الدور", splitRoleLabel[split.role]],
        ["رقم الدفعة", n(String(p.seq))],
        ["تاريخ الدفع", n(pDate(p.paidOn))],
        ["طريقة الدفع", payMethodLabel[p.method]],
        ["سجّلها", esc(recorder)],
      ])}</dl></div>
      <div class="box"><h3>البيع</h3><dl>${rows([
        ["رقم البيع", n(esc(sale.refNo))],
        ["المشتري", esc(sale.customer.name)],
        ["المشروع", esc(sale.project?.nameAr)],
        ["الوحدة", sale.unit ? n(esc(sale.unit.code)) : null],
        ["المطوّر", esc(sale.project?.developer.name)],
      ])}</dl></div>
    </div>
    <h2>ملخص الحصة</h2>
    <table><tbody>
      <tr><td>إجمالي الحصة (${pPct(split.percentage)})</td><td class="n">${pIqd(total)}</td></tr>
      <tr><td>المدفوع حتى هذه الدفعة</td><td class="n">${pIqd(paidToDate)}</td></tr>
      <tr class="total"><td>المتبقي</td><td class="n">${pIqd(remaining)}</td></tr>
    </tbody></table>
    <h2>سجل الدفعات</h2>
    <table><thead><tr><th>#</th><th>التاريخ</th><th>الطريقة</th><th class="n">المبلغ</th><th>ملاحظات</th></tr></thead><tbody>${history}</tbody></table>
    ${p.notes ? `<div class="box" style="margin-top:10px"><h3>ملاحظات</h3>${esc(p.notes)}</div>` : ""}
    <div class="sign"><div>توقيع المستلم</div><div>توقيع المحاسب</div><div>توقيع المدير</div></div>`;
}
