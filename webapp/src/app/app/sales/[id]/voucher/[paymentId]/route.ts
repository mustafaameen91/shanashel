import { renderPdf, pdfResponse } from "@/lib/pdf";
import { agencyLetterhead, docPage, financeUser, forbidden, notFoundRes, pDate } from "@/lib/finance-docs/shared";
import { VOUCHER_CSS, loadVoucher, voucherBody } from "@/lib/finance-docs/sales";

/** سند صرف عمولة: one installment paid on a split. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string; paymentId: string }> }) {
  const user = await financeUser();
  if (!user) return forbidden();
  const { id, paymentId } = await params;
  const p = await loadVoucher(user.agencyId, id, paymentId);
  if (!p) return notFoundRes();
  const ref = `${p.split.sale.refNo ?? ""} / ${p.seq}`;
  const html = await docPage(await agencyLetterhead(user.agencyId), { title: "سند صرف عمولة", ref, date: pDate(p.paidOn) }, await voucherBody(p), VOUCHER_CSS);
  return pdfResponse(await renderPdf(html), `voucher-${p.split.sale.refNo}-${p.seq}.pdf`);
}
