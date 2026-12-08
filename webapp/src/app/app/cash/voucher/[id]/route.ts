import { prisma } from "@/lib/db";
import { currentUser, isFinance } from "@/lib/session";
import { pdfResponse, renderPdf } from "@/lib/pdf";
import { payMethodLabel } from "@/lib/labels";
import { agencyLetterhead, docPage, esc, iqdWords, pDate, pIqd, pUsd } from "@/lib/finance-docs/shared";

/** Cash voucher: OUT → سند صرف, IN → سند قبض (Lintel cash.ts voucher.pdf). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user?.agencyId || !isFinance(user.role)) return new Response("Forbidden", { status: 403 });
  const { id } = await params;
  const e = await prisma.cashEntry.findFirst({
    where: { id, agencyId: user.agencyId },
    include: { category: true, counterpartyUser: { select: { name: true } }, project: { select: { nameAr: true } } },
  });
  if (!e) return new Response("Not found", { status: 404 });
  const createdBy = e.createdById ? await prisma.user.findFirst({ where: { id: e.createdById }, select: { name: true } }) : null;

  const out = e.direction === "OUT";
  const ref = `${out ? "ص" : "ق"}-${e.id.slice(-8).toUpperCase()}`;
  const amountIqd = Number(e.amountIqd);
  const cell = (k: string, v: string) => `<div class="box"><h3>${k}</h3><div>${v || "-"}</div></div>`;
  const body = `
  <section class="amount">
    <div class="muted">${out ? "المبلغ المصروف" : "المبلغ المقبوض"}</div>
    <div class="iqd num">${pIqd(amountIqd)}</div>
    <div class="muted num">${pUsd(e.amountUsd)}${e.enteredCurrency === "USD" ? " (المبلغ المُدخل بالدولار)" : ""}</div>
    <div class="words">${iqdWords(amountIqd)}</div>
  </section>
  <div class="grid">
    ${cell(out ? "المستلم / الجهة" : "الدافع / الجهة", esc(e.counterpartyName || e.counterpartyUser?.name))}
    ${cell(out ? "نوع المصروف" : "نوع الإيراد", esc(e.category.name))}
    ${cell(out ? "تاريخ الصرف" : "تاريخ القبض", `<span class="num">${pDate(e.entryDate)}</span>`)}
    ${cell("طريقة الدفع", esc(payMethodLabel[e.method]))}
    ${cell("المشروع", esc(e.project?.nameAr))}
    ${cell("سعر الصرف المستخدم", `<span class="num">${Number(e.fxRateIqdPerUsd).toLocaleString("en-US")}</span> د.ع لكل دولار`)}
  </div>
  ${e.description ? `<div class="box" style="margin-top:10px"><h3>البيان</h3><div>${esc(e.description)}</div></div>` : ""}
  ${createdBy ? `<p class="muted" style="margin-top:10px">أدخل السند: ${esc(createdBy.name)}</p>` : ""}
  <div class="sign" style="grid-template-columns:1fr 1fr">
    <div>${out ? "توقيع المستلم" : "توقيع الدافع"}</div>
    <div>توقيع المسؤول / الختم</div>
  </div>`;
  const css = `.amount{border:1.5px solid var(--color-ink);border-radius:12px;padding:18px;text-align:center;margin:18px 0}
  .amount .iqd{font-family:"IBM Plex Sans Arabic",Arial,sans-serif;font-size:24pt;font-weight:700;margin-top:4px}
  .amount .words{display:inline-block;margin-top:10px}`;
  const html = await docPage(await agencyLetterhead(user.agencyId), { title: out ? "سند صرف" : "سند قبض", ref, date: pDate(e.entryDate) }, body, css);
  return pdfResponse(await renderPdf(html), `${out ? "سند-صرف" : "سند-قبض"}-${ref}.pdf`);
}
