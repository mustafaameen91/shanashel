"use client";
// Sale files on the detail page: a split's receipt image and the 6 fixed attachment slots.
// Each upload is its own small server action (one file per request).
import { FileText, ImagePlus, Paperclip, Trash2, Upload } from "lucide-react";
import { ActionForm, ConfirmButton, Dialog, SubmitButton, type ActionResult } from "@/components/client";
import { btn, cx } from "@/components/ui";

type Act = (prev: ActionResult, form: FormData) => Promise<ActionResult>;
const IMAGES = "image/jpeg,image/png,image/webp,image/heic,image/heif";

export function ReceiptImage({
  splitId, name, url, canEdit, upload, remove,
}: {
  splitId: string; name: string; url: string | null; canEdit: boolean; upload: Act; remove: (f: FormData) => Promise<void>;
}) {
  if (!url && !canEdit) return null;
  return (
    <Dialog
      title={`صورة وصل الاستلام · ${name}`}
      trigger={(open) =>
        url ? (
          <button type="button" onClick={open} className="block size-11 overflow-hidden rounded-s border border-line bg-paper" aria-label={`صورة وصل ${name}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="" className="size-full object-cover" />
          </button>
        ) : (
          <button type="button" onClick={open} className={btn("ghost", "sm")} aria-label={`رفع صورة وصل ${name}`} title="رفع صورة الوصل">
            <ImagePlus className="size-4" />
          </button>
        )
      }
    >
      {(close) => (
        <div className="space-y-4">
          {url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt={`وصل ${name}`} className="max-h-[55vh] w-full rounded-m border border-line object-contain" />
          )}
          {canEdit ? (
            <ActionForm action={upload} onSuccess={close} className="space-y-3">
              <input type="hidden" name="splitId" value={splitId} />
              <input type="file" name="file" accept={IMAGES} required className="block w-full text-caption text-slate file:me-3 file:rounded-s file:border-0 file:bg-petrol/10 file:px-3 file:py-2 file:text-petrol" />
              <div className="flex flex-wrap items-center justify-between gap-2">
                {url ? (
                  <ConfirmButton action={remove} fields={{ splitId }} confirm="حذف صورة الوصل؟">
                    <Trash2 className="size-4" /> حذف الصورة
                  </ConfirmButton>
                ) : <span />}
                <SubmitButton size="sm"><Upload className="size-4" /> {url ? "استبدال الصورة" : "رفع الصورة"}</SubmitButton>
              </div>
            </ActionForm>
          ) : (
            <p className="text-caption text-slate">البيع مقفل، لا يمكن تغيير الصورة.</p>
          )}
        </div>
      )}
    </Dialog>
  );
}

export function AttachmentSlot({
  saleId, slot, label, file, canEdit, upload, remove,
}: {
  saleId: string; slot: number; label: string; file: { id: string; url: string; originalName: string; mimeType: string } | null;
  canEdit: boolean; upload: Act; remove: (f: FormData) => Promise<void>;
}) {
  const isImage = file?.mimeType.startsWith("image/");
  return (
    <li className={cx("flex items-center gap-3 rounded-m border px-3 py-3", file ? "border-line bg-surface" : "border-dashed border-line bg-paper/40")}>
      {file && isImage ? (
        <a href={file.url} target="_blank" rel="noreferrer" className="block size-12 shrink-0 overflow-hidden rounded-s border border-line">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={file.url} alt="" className="size-full object-cover" />
        </a>
      ) : (
        <span className="grid size-12 shrink-0 place-items-center rounded-s bg-paper text-slate">
          {file ? <FileText className="size-5 text-petrol" /> : <Paperclip className="size-5" />}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-caption font-medium text-ink">{label}</span>
        {file ? (
          <a href={file.url} target="_blank" rel="noreferrer" className="block truncate text-micro text-petrol hover:underline">{file.originalName}</a>
        ) : (
          <span className="block text-micro text-slate">{canEdit ? "لم يُرفع ملف" : "فارغ"}</span>
        )}
      </span>
      {canEdit && (
        <span className="flex items-center gap-1">
          <ActionForm action={upload} className="contents">
            <input type="hidden" name="saleId" value={saleId} />
            <input type="hidden" name="slot" value={slot} />
            <label className={cx(btn("ghost", "sm"), "cursor-pointer")} title={file ? "استبدال" : "رفع ملف"}>
              <Upload className="size-4" />
              <span className="sr-only">{file ? `استبدال ${label}` : `رفع ${label}`}</span>
              <input
                type="file"
                name="file"
                accept={`${IMAGES},application/pdf`}
                className="sr-only"
                onChange={(e) => e.currentTarget.form?.requestSubmit()}
              />
            </label>
          </ActionForm>
          {file && (
            <ConfirmButton action={remove} fields={{ id: file.id }} variant="ghost" confirm={`حذف مرفق «${label}»؟`}>
              <Trash2 className="size-4" />
              <span className="sr-only">حذف</span>
            </ConfirmButton>
          )}
        </span>
      )}
    </li>
  );
}
