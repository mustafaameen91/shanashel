import { renderPdf, pdfResponse } from "@/lib/pdf";
import { agencyLetterhead, docPage, financeUser, forbidden, notFoundRes, pDate } from "@/lib/finance-docs/shared";
import { INVOICE_CSS, invoiceBody, loadSaleDoc } from "@/lib/finance-docs/sales";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await financeUser();
  if (!user) return forbidden();
  const sale = await loadSaleDoc(user.agencyId, (await params).id);
  if (!sale) return notFoundRes();
  const html = await docPage(await agencyLetterhead(user.agencyId), { title: "فاتورة عمولة", ref: sale.refNo, date: pDate(sale.saleDate) }, invoiceBody(sale), INVOICE_CSS);
  return pdfResponse(await renderPdf(html), `invoice-${sale.refNo}.pdf`);
}
