"use client";
import { useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Check, Undo2, X } from "lucide-react";
import { SubmitButton } from "@/components/client";
import { Avatar, Badge, Num, Textarea, btn, type Tone } from "@/components/ui";
import { ago, fmtDateTime } from "@/lib/format";
import { fmtCompact } from "@/lib/money";
import { trackLabel } from "@/lib/labels";
import { approveTransfer, cancelTransfer, rejectTransfer } from "./actions";

export type TransferRow = {
  id: string;
  leadId: string;
  track: "SALE" | "RENT";
  trackHref: string;
  client: string;
  stage: string;
  project: string | null;
  value: number | null;
  from: string;
  to: string;
  requestedBy: string;
  mine: boolean;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  note: string | null;
  decisionNote: string | null;
  decidedBy: string | null;
  createdAt: string;
  decidedAt: string | null;
};

const statusMeta: Record<TransferRow["status"], { label: string; tone: Tone }> = {
  PENDING: { label: "بانتظار القرار", tone: "warn" },
  APPROVED: { label: "تمت الموافقة", tone: "gain" },
  REJECTED: { label: "مرفوض", tone: "flag" },
  CANCELLED: { label: "أُلغي", tone: "neutral" },
};

export function TransferList({ items, manager }: { items: TransferRow[]; manager: boolean }) {
  return (
    <ul className="space-y-3">
      {items.map((t) => (
        <Row key={t.id} t={t} manager={manager} />
      ))}
    </ul>
  );
}

function Row({ t, manager }: { t: TransferRow; manager: boolean }) {
  const [rejecting, setRejecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (fn: () => Promise<{ ok: boolean; error?: string }>) => {
    setError(null);
    const r = await fn();
    if (!r.ok) setError(r.error ?? "تعذّر تنفيذ الطلب");
  };
  const pending = t.status === "PENDING";

  return (
    <li className="rounded-m border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Link href={`/app/leads/${t.leadId}`} className="font-display text-bodyL font-semibold text-ink hover:text-petrol">
          {t.client}
        </Link>
        <Badge tone="petrol">{trackLabel[t.track]}</Badge>
        {t.mine && <Badge>طلبك</Badge>}
        {!pending && <Badge tone={statusMeta[t.status].tone}>{statusMeta[t.status].label}</Badge>}
        <span className="ms-auto text-caption text-slate">{ago(t.createdAt)}</span>
      </div>
      <p className="mt-1 text-caption text-slate">
        {t.stage}
        {t.project && <> · {t.project}</>}
        {t.value != null && <> · <Num>{fmtCompact(t.value)}</Num></>} · قدّمه {t.requestedBy}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-body">
        <span className="flex items-center gap-2"><Avatar name={t.from} size="sm" /> {t.from}</span>
        <ArrowLeft className="size-4 text-slate" aria-label="إلى" />
        <span className="flex items-center gap-2 font-medium"><Avatar name={t.to} size="sm" /> {t.to}</span>
      </div>
      {t.note && <p className="mt-3 rounded-s bg-paper px-3 py-2 text-body text-ink">{t.note}</p>}
      {!pending && (t.decidedBy || t.decisionNote) && (
        <p className="mt-2 text-caption text-slate">
          {t.decidedBy && <>حسمه {t.decidedBy} {t.decidedAt && fmtDateTime(t.decidedAt)}</>}
          {t.decisionNote && <>. {t.decisionNote}</>}
        </p>
      )}

      {pending && (
        <div className="mt-4 border-t border-line pt-3">
          {rejecting ? (
            <form action={(fd) => run(() => rejectTransfer(t.id, fd))} className="space-y-2">
              <Textarea name="note" rows={2} maxLength={1000} placeholder="سبب الرفض (يصل إلى مقدّم الطلب)" aria-label="سبب الرفض" autoFocus />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setRejecting(false)} className={btn("ghost", "sm")}>تراجع</button>
                <SubmitButton variant="danger" size="sm"><X className="size-4" /> رفض الطلب</SubmitButton>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap justify-end gap-2">
              {(t.mine || manager) && (
                <form action={() => run(() => cancelTransfer(t.id))}>
                  <SubmitButton variant="ghost" size="sm"><Undo2 className="size-4" /> إلغاء الطلب</SubmitButton>
                </form>
              )}
              {manager && (
                <>
                  <button type="button" onClick={() => setRejecting(true)} className={btn("secondary", "sm")}>
                    <X className="size-4" /> رفض
                  </button>
                  <form action={(fd) => run(() => approveTransfer(t.id, fd))}>
                    <SubmitButton size="sm"><Check className="size-4" /> موافقة وتحويل</SubmitButton>
                  </form>
                </>
              )}
            </div>
          )}
          {error && (
            <p role="alert" className="mt-2 flex items-center gap-1.5 text-caption text-flag">
              <AlertCircle className="size-4 shrink-0" /> {error}
            </p>
          )}
        </div>
      )}
    </li>
  );
}
