"use client";
// wa.me button with the agency's canned templates ({name} / {phone} filled in). A blank chat is one choice.
// Usage: <WhatsAppButton phone={client.phone} clientName={client.name} templates={templates} />
// `templates` is optional: without it the list is fetched on first open.
import { useEffect, useRef, useState } from "react";
import { ChevronDown, LoaderCircle, MessageCircle, PenLine } from "lucide-react";
import { btn, cx } from "@/components/ui";
import { fmtPhone } from "@/lib/format";
import { getWhatsappTemplates } from "./actions";

export type WaTemplate = { id: string; name: string; body: string };

export const fillTemplate = (body: string, name?: string | null, phone?: string | null) =>
  body.replace(/\{name\}/g, name ?? "").replace(/\{phone\}/g, phone ? fmtPhone(phone) : "");

/** +9647701234567 / 07701234567 -> https://wa.me/9647701234567?text=… */
export function waLink(phone: string, text?: string) {
  let d = phone.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0")) d = `964${d.slice(1)}`;
  else if (!d.startsWith("964")) d = `964${d}`;
  return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function WhatsAppButton({
  phone,
  clientName,
  templates: given,
  size = "md",
  label = "واتساب",
}: {
  phone: string | null | undefined;
  clientName?: string | null;
  templates?: WaTemplate[];
  size?: "sm" | "md";
  /** Pass "" for an icon-only button (rows, cards). */
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [templates, setTemplates] = useState<WaTemplate[] | null>(given ?? null);
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", off);
    document.addEventListener("keydown", off);
    return () => {
      document.removeEventListener("mousedown", off);
      document.removeEventListener("keydown", off);
    };
  }, [open]);

  if (!phone) return null;

  const toggle = () => {
    setOpen((o) => !o);
    if (!templates && !failed) getWhatsappTemplates().then(setTemplates, () => setFailed(true));
  };
  const send = (body?: string) => {
    window.open(waLink(phone, body ? fillTemplate(body, clientName, phone) : undefined), "_blank", "noopener,noreferrer");
    setOpen(false);
  };

  return (
    <span ref={ref} className="relative z-10 inline-flex" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label || "مراسلة واتساب"}
        title="مراسلة واتساب"
        className={cx(btn("secondary", size), !label && (size === "sm" ? "px-2" : "px-2.5"))}
      >
        <MessageCircle className="size-4" />
        {label}
        <ChevronDown className="size-3.5 text-slate" />
      </button>
      {open && (
        <div role="menu" className="absolute end-0 top-full z-30 mt-1 w-72 rounded-m border border-line bg-surface p-1.5 text-start shadow-float">
          <p className="border-b border-line px-2 pb-2 pt-1 text-caption text-slate">اختر رسالة جاهزة</p>
          <button type="button" role="menuitem" onClick={() => send()} className="mt-1 flex w-full items-center gap-2 rounded-s px-2 py-2 text-body text-ink hover:bg-paper">
            <PenLine className="size-4 text-slate" /> محادثة فارغة
          </button>
          {templates?.map((t) => (
            <button key={t.id} type="button" role="menuitem" onClick={() => send(t.body)} className="block w-full rounded-s px-2 py-2 text-start hover:bg-paper">
              <span className="block text-body font-medium text-ink">{t.name}</span>
              <span className="line-clamp-2 text-caption text-slate">{fillTemplate(t.body, clientName, phone)}</span>
            </button>
          ))}
          {!templates && !failed && (
            <p className="flex items-center gap-2 px-2 py-2 text-caption text-slate">
              <LoaderCircle className="size-4 animate-spin" /> جارٍ تحميل القوالب…
            </p>
          )}
          {failed && <p className="px-2 py-2 text-caption text-flag">تعذّر تحميل القوالب. يمكنك فتح محادثة فارغة.</p>}
          {templates && templates.length === 0 && <p className="px-2 py-2 text-caption text-slate">لا قوالب بعد. يضيفها المدير من الإعدادات.</p>}
        </div>
      )}
    </span>
  );
}
