import { ArrowLeft, ArrowRight, ImagePlus, Star, Trash2 } from "lucide-react";
import { Card, EmptyState, Num, btn, cx } from "@/components/ui";
import { ConfirmButton } from "@/components/client";
import { UploadField } from "../../apply/UploadField";
import { deleteListingImage, moveListingImage, uploadListingImage } from "./actions";

type Img = { id: string; url: string };

/** Server-rendered gallery: first image is the cover; reorder with arrows (RTL: "up" = towards the start). */
export function Gallery({ listingId, images, legacyCover, editable }: { listingId: string; images: Img[]; legacyCover: string | null; editable: boolean }) {
  const shown: (Img & { legacy?: boolean })[] = images.length ? images : legacyCover ? [{ id: "legacy", url: legacyCover, legacy: true }] : [];
  return (
    <Card
      title={<>صور العقار <Num className="text-caption font-normal text-slate">({images.length || (legacyCover ? 1 : 0)})</Num></>}
      actions={editable ? <UploadField action={uploadListingImage} fields={{ listingId }} label="إضافة صورة" /> : undefined}
    >
      {shown.length === 0 ? (
        <EmptyState icon={ImagePlus} title="لا صور بعد" description="الإعلانات بالصور الحقيقية تحصل على مشاهدات أكثر بكثير. أضف صورة تلو الأخرى، والأولى تصبح الغلاف." />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {shown.map((im, i) => (
            <li key={im.id} className="group relative overflow-hidden rounded-s border border-line">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={im.url} alt={`صورة ${i + 1}`} loading="lazy" className="aspect-[4/3] w-full object-cover" />
              {i === 0 && <span className="absolute start-2 top-2 rounded-full bg-ink/80 px-2 py-0.5 text-micro text-white">الغلاف</span>}
              {editable && !im.legacy && (
                <div className="flex items-center justify-between gap-1 border-t border-line bg-surface px-1.5 py-1">
                  <div className="flex">
                    <MoveBtn id={im.id} dir="up" disabled={i === 0} label="تقديم"><ArrowRight className="size-4" /></MoveBtn>
                    <MoveBtn id={im.id} dir="down" disabled={i === shown.length - 1} label="تأخير"><ArrowLeft className="size-4" /></MoveBtn>
                    {i > 0 && <MoveBtn id={im.id} dir="cover" label="جعلها الغلاف"><Star className="size-4" /></MoveBtn>}
                  </div>
                  <ConfirmButton action={deleteListingImage} fields={{ id: im.id }} confirm="حذف هذه الصورة؟ يعود الإعلان لمراجعة شناشيل." variant="ghost">
                    <Trash2 className="size-4" /><span className="sr-only">حذف</span>
                  </ConfirmButton>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {editable && <p className="mt-3 text-micro text-slate">صورة واحدة في كل مرة، حتى 20 صورة. تُحفظ بصيغة WebP مضغوطة ولا تُنشر الصورة الأصلية. أي تغيير في الصور يعيد الإعلان للمراجعة.</p>}
    </Card>
  );
}

function MoveBtn({ id, dir, disabled, label, children }: { id: string; dir: string; disabled?: boolean; label: string; children: React.ReactNode }) {
  return (
    <form action={moveListingImage}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="dir" value={dir} />
      <button disabled={disabled} title={label} aria-label={label} className={cx(btn("ghost", "sm"), "px-1.5")}>{children}</button>
    </form>
  );
}
