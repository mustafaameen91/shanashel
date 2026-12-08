import { FileDown, FileText, Paperclip, X } from "lucide-react";
import { ConfirmButton } from "@/components/client";
import { btn } from "@/components/ui";
import { deleteCashReceipt } from "./actions";

/** View the receipt (and remove it, managers). Replacing happens in the edit dialog. */
export function ReceiptCell({ url, entryId, canDelete }: { url: string | null; entryId?: string; canDelete?: boolean }) {
  if (!url) return <span className="text-caption text-slate/60" title="لا يوجد وصل"><Paperclip className="size-4" aria-label="لا يوجد وصل" /></span>;
  return (
    <span className="inline-flex items-center">
      <a href={url} target="_blank" rel="noreferrer" className={btn("ghost", "sm")} title="عرض الوصل" aria-label="عرض الوصل">
        <FileText className="size-4 text-petrol" />
      </a>
      {canDelete && entryId && (
        <ConfirmButton action={deleteCashReceipt} fields={{ id: entryId }} variant="ghost" confirm="حذف الوصل المرفق بهذه الحركة؟">
          <X className="size-3.5" aria-label="حذف الوصل" />
        </ConfirmButton>
      )}
    </span>
  );
}

export function VoucherLink({ entryId, direction }: { entryId: string; direction: "IN" | "OUT" }) {
  const label = direction === "OUT" ? "سند صرف PDF" : "سند قبض PDF";
  return (
    <a href={`/app/cash/voucher/${entryId}`} target="_blank" rel="noreferrer" className={btn("ghost", "sm")} title={label} aria-label={label}>
      <FileDown className="size-4" />
    </a>
  );
}
