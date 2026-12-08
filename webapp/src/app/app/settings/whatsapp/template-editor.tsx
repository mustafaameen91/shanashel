"use client";
import { useRef, useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { ActionForm, Dialog, SubmitButton } from "@/components/client";
import { Field, Input, btn, cx, inputClass } from "@/components/ui";
import { fillTemplate } from "@/components/crm/WhatsAppButton";
import { saveTemplate } from "./actions";

type Tpl = { id: string; name: string; body: string; sort: number };
const TOKENS = [
  { token: "{name}", label: "اسم العميل" },
  { token: "{phone}", label: "رقم العميل" },
];

/** Live preview with sample values, as the client will receive it. */
export function Bubble({ body }: { body: string }) {
  return (
    <div className="rounded-m bg-paper p-4">
      <p className="mb-2 text-micro text-slate">معاينة الرسالة</p>
      <div className="ms-auto w-fit max-w-[85%] whitespace-pre-line rounded-m rounded-se-none bg-gain/10 px-3 py-2 text-body text-ink">
        {body.trim() ? fillTemplate(body, "أحمد كريم", "+9647701234567") : <span className="text-slate">اكتب نص الرسالة لتظهر هنا.</span>}
      </div>
    </div>
  );
}

function Editor({ tpl, close }: { tpl?: Tpl; close: () => void }) {
  const [body, setBody] = useState(tpl?.body ?? "");
  const ref = useRef<HTMLTextAreaElement>(null);
  const insert = (token: string) => {
    const el = ref.current;
    const start = el?.selectionStart ?? body.length;
    const end = el?.selectionEnd ?? body.length;
    setBody(body.slice(0, start) + token + body.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + token.length, start + token.length);
    });
  };
  return (
    <ActionForm action={saveTemplate} onSuccess={close} className="space-y-4">
      {tpl && <input type="hidden" name="templateId" value={tpl.id} />}
      <div className="grid grid-cols-[1fr_96px] gap-3">
        <Field label="اسم القالب">
          <Input name="name" required maxLength={60} defaultValue={tpl?.name} placeholder="مثال: ترحيب بعد الاتصال" />
        </Field>
        <Field label="الترتيب">
          <Input name="sort" type="number" min={0} max={999} defaultValue={tpl?.sort ?? 0} dir="ltr" />
        </Field>
      </div>
      <div>
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-caption font-medium text-ink">نص الرسالة</span>
          <span className="flex gap-1">
            {TOKENS.map((t) => (
              <button key={t.token} type="button" onClick={() => insert(t.token)} className={btn("secondary", "sm")}>
                <Plus className="size-3" /> {t.label}
              </button>
            ))}
          </span>
        </div>
        <textarea ref={ref} className={cx(inputClass, "resize-y")} name="body" required rows={5} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="مرحباً {name}، شكراً لتواصلك مع مكتبنا…" aria-label="نص الرسالة" />
        <p className="mt-1 text-micro text-slate">يُستبدل <bdi className="num">{"{name}"}</bdi> باسم العميل و<bdi className="num">{"{phone}"}</bdi> برقمه عند الإرسال.</p>
      </div>
      <Bubble body={body} />
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <button type="button" onClick={close} className={btn("ghost")}>إلغاء</button>
        <SubmitButton>{tpl ? "حفظ القالب" : "إضافة القالب"}</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function TemplateDialog({ tpl }: { tpl?: Tpl }) {
  return (
    <Dialog
      title={tpl ? "تعديل القالب" : "قالب جديد"}
      wide
      trigger={(open) =>
        tpl ? (
          <button type="button" onClick={open} className={btn("ghost", "sm")}>
            <Pencil className="size-3.5" /> تعديل
          </button>
        ) : (
          <button type="button" onClick={open} className={btn("primary")}>
            <Plus className="size-4" /> قالب جديد
          </button>
        )
      }
    >
      {(close) => <Editor tpl={tpl} close={close} />}
    </Dialog>
  );
}
