"use client";
import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { ActionForm, Dialog, SubmitButton } from "@/components/client";
import { Field, Input, Select, btn } from "@/components/ui";
import { saveBanner } from "./actions";

type Banner = { id: string; titleAr: string; subtitleAr: string | null; linkType: string; linkValue: string | null; sortOrder: number; imageUrl: string };

export function BannerDialog({ banner, nextOrder }: { banner?: Banner & { linkLabel?: string }; nextOrder?: number }) {
  const [linkType, setLinkType] = useState(banner?.linkType ?? "none");
  return (
    <Dialog
      title={banner ? "تعديل البانر" : "بانر جديد"}
      trigger={(open) =>
        banner ? (
          <button type="button" onClick={open} className={btn("ghost", "sm")} aria-label={`تعديل ${banner.titleAr}`}>
            <Pencil className="size-4" /> تعديل
          </button>
        ) : (
          <button type="button" onClick={open} className={btn()}>
            <Plus className="size-4" /> بانر جديد
          </button>
        )
      }
    >
      {(close) => (
        <ActionForm action={saveBanner} onSuccess={close} className="space-y-4">
          {banner && <input type="hidden" name="id" value={banner.id} />}
          <Field label="العنوان">
            <Input name="titleAr" required minLength={2} maxLength={120} defaultValue={banner?.titleAr} placeholder="مثال: شقق جاهزة في المنصور" />
          </Field>
          <Field label="العنوان الفرعي (اختياري)">
            <Input name="subtitleAr" maxLength={200} defaultValue={banner?.subtitleAr ?? ""} />
          </Field>
          <Field label={banner ? "استبدال الصورة (اختياري)" : "الصورة"} hint="تُحوَّل إلى WebP بعرض أقصى 2000 بكسل. يُفضّل مقاس عريض 16:7.">
            <Input type="file" name="image" accept="image/jpeg,image/png,image/webp,image/heic,image/avif" required={!banner} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
            <Field label="عند الضغط">
              <Select
                name="linkType"
                value={linkType}
                onChange={(e) => setLinkType(e.target.value)}
                options={[
                  { value: "none", label: "بلا رابط" },
                  { value: "listing", label: "فتح إعلان" },
                  { value: "url", label: "رابط خارجي" },
                ]}
              />
            </Field>
            {linkType !== "none" && (
              <Field label={linkType === "listing" ? "رمز الإعلان" : "الرابط"}>
                <Input
                  name="linkValue"
                  required
                  dir="ltr"
                  defaultValue={banner?.linkType === linkType ? (banner.linkLabel ?? banner.linkValue ?? "") : ""}
                  placeholder={linkType === "listing" ? "SHN-2401" : "https://"}
                  className="num"
                />
              </Field>
            )}
          </div>
          <Field label="الترتيب" hint="الأصغر يظهر أولاً.">
            <Input name="sortOrder" type="number" min={0} max={999} required defaultValue={banner?.sortOrder ?? nextOrder ?? 0} className="num w-28" />
          </Field>
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <button type="button" onClick={close} className={btn("ghost")}>إلغاء</button>
            <SubmitButton pendingLabel="جارٍ الحفظ...">حفظ البانر</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Dialog>
  );
}
