import Link from "next/link";
import { BedDouble, Copy, FileCheck2, Lock, Maximize2, Star, TriangleAlert } from "lucide-react";
import type { Listing, ReviewState } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { ago, fmtPhone } from "@/lib/format";
import { fmtIqd, fmtUsd, num } from "@/lib/money";
import { purposeLabel, reviewStateLabel } from "@/lib/labels";
import { Badge, EmptyState, Num, PageHeader, Tabs, VerifiedSeal } from "@/components/ui";
import { SubmitButton } from "@/components/client";
import { NoteAction } from "../NoteAction";
import { approveListing, reviewListing, toggleFeatured } from "./actions";
import { reviewTone } from "./tones";

const TABS: { key: string; label: string; state?: ReviewState }[] = [
  { key: "pending", label: "بانتظار المراجعة", state: "PENDING" },
  { key: "edit", label: "يحتاج تعديل", state: "NEEDS_EDIT" },
  { key: "approved", label: "منشور", state: "APPROVED" },
  { key: "rejected", label: "مرفوض", state: "REJECTED" },
  { key: "all", label: "الكل" },
];

const FX = 1310; // shortcut: fixed IQD/USD for the price-realism hint only; use FxRate if USD listings become common
const iqd = (l: Pick<Listing, "priceAmount" | "priceCurrency">) => num(l.priceAmount) * (l.priceCurrency === "USD" ? FX : 1);

function median(xs: number[]) {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export default async function ListingsQueue({ searchParams }: PageProps<"/admin/listings">) {
  await requireAdmin();
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.tab) ?? TABS[0];

  const [groups, listings, all] = await Promise.all([
    prisma.listing.groupBy({ by: ["reviewState"], _count: true }),
    prisma.listing.findMany({
      where: tab.state ? { reviewState: tab.state } : {},
      orderBy: { createdAt: tab.state === "PENDING" ? "asc" : "desc" },
      include: {
        agency: { select: { id: true, nameAr: true, status: true } },
        images: { orderBy: { sort: "asc" }, select: { id: true, url: true } },
        features: { select: { id: true, labelAr: true } },
      },
    }),
    // Every listing feeds the price/m² median and the duplicate check.
    prisma.listing.findMany({
      select: { id: true, agencyId: true, titleAr: true, referenceCode: true, districtAr: true, status: true, propertyTypeAr: true, purpose: true, priceAmount: true, priceCurrency: true, areaSize: true },
    }),
  ]);
  const count = (s?: ReviewState) => (s ? groups.find((g) => g.reviewState === s)?._count ?? 0 : groups.reduce((n, g) => n + g._count, 0));

  const buckets = new Map<string, number[]>();
  for (const l of all) {
    if (l.areaSize <= 0) continue;
    const k = `${l.propertyTypeAr}|${l.purpose}`;
    buckets.set(k, [...(buckets.get(k) ?? []), iqd(l) / l.areaSize]);
  }
  const suspicious = (l: Listing) => {
    const xs = buckets.get(`${l.propertyTypeAr}|${l.purpose}`) ?? [];
    if (xs.length < 3 || l.areaSize <= 0) return false; // too few comparables to judge
    return iqd(l) / l.areaSize < 0.5 * median(xs);
  };

  // Likely duplicate: same purpose; same agency, or same district + type; price (same currency) and area each within 5%.
  const near = (a: number, b: number) => Math.abs(a - b) <= 0.05 * Math.max(a, b);
  const duplicates = (l: Listing) =>
    all.filter(
      (o) =>
        o.id !== l.id &&
        o.status !== "ARCHIVED" &&
        (o.agencyId === l.agencyId || (o.districtAr === l.districtAr && o.propertyTypeAr === l.propertyTypeAr)) &&
        o.purpose === l.purpose &&
        o.priceCurrency === l.priceCurrency &&
        near(num(o.priceAmount), num(l.priceAmount)) &&
        near(o.areaSize, l.areaSize),
    ).slice(0, 3);

  return (
    <>
      <PageHeader title="مراجعة الإعلانات" description="لا يظهر أي إعلان في السوق قبل موافقة فريق المنصة. الأقدم أولاً." />
      <Tabs active={tab.key} items={TABS.map((t) => ({ key: t.key, label: t.label, href: `/admin/listings?tab=${t.key}`, count: count(t.state) }))} />

      {listings.length === 0 ? (
        <div className="rounded-m border border-line bg-surface">
          <EmptyState
            icon={FileCheck2}
            title={tab.state === "PENDING" ? "لا إعلانات بانتظار المراجعة" : "لا إعلانات في هذه القائمة"}
            description={tab.state === "PENDING" ? "تمت مراجعة كل الإعلانات الجديدة." : undefined}
          />
        </div>
      ) : (
        <ul className="space-y-3">
          {listings.map((l) => {
            const flag = suspicious(l);
            const dups = duplicates(l);
            const accepted = l.agency.status === "ACCEPTED";
            const gallery = l.images.length ? l.images.map((i) => i.url) : l.imageUrl ? [l.imageUrl] : [];
            return (
              <li key={l.id} id={l.id} className="flex scroll-mt-6 gap-5 rounded-m border border-line bg-surface p-4">
                <div className="w-52 shrink-0">
                  {gallery.length ? (
                    <a href={gallery[0]} target="_blank" rel="noopener noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={gallery[0]} alt="" className="h-36 w-52 rounded-s object-cover" />
                    </a>
                  ) : (
                    <span className="grid h-36 w-52 place-items-center rounded-s bg-paper text-caption text-slate">بدون صورة</span>
                  )}
                  {gallery.length > 1 && (
                    <div className="mt-1.5 grid grid-cols-4 gap-1">
                      {gallery.slice(1, 9).map((src, i) => (
                        <a key={src} href={src} target="_blank" rel="noopener noreferrer" aria-label={`الصورة ${i + 2}`}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={src} alt="" loading="lazy" className="aspect-square w-full rounded-s object-cover" />
                        </a>
                      ))}
                    </div>
                  )}
                  <p className="mt-1 text-micro text-slate"><Num>{gallery.length}</Num> صورة</p>
                </div>

                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="flex flex-wrap items-center gap-2 text-bodyL font-semibold text-ink">
                        {l.titleAr} {l.isVerified && <VerifiedSeal />}
                      </h2>
                      <p className="mt-0.5 text-caption text-slate">
                        <Link href={`/admin/agencies/${l.agency.id}`} className="text-petrol hover:underline">{l.agency.nameAr}</Link>
                        {" · "}<Num>{l.referenceCode}</Num>{" · "}أُضيف {ago(l.createdAt)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {l.isFeatured && <Badge tone="petrol"><Star className="size-3.5" /> مميّز</Badge>}
                      {!accepted && <Badge tone="warn">الشركة غير مقبولة بعد، لا يُنشر</Badge>}
                      {dups.length > 0 && <Badge tone="warn"><Copy className="size-3.5" /> إعلان مشابه محتمل</Badge>}
                      {flag && <Badge tone="flag"><TriangleAlert className="size-3.5" /> سعر غير واقعي؟</Badge>}
                      <Badge tone={reviewTone[l.reviewState]}>{reviewStateLabel[l.reviewState]}</Badge>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-body">
                    <Num className="font-display text-title font-semibold text-ink">{l.priceCurrency === "USD" ? fmtUsd(l.priceAmount) : fmtIqd(l.priceAmount)}</Num>
                    <span className="text-slate">{l.propertyTypeAr} · {purposeLabel[l.purpose]} · {l.districtAr}</span>
                    <span className="flex items-center gap-1 text-slate"><Maximize2 className="size-3.5" /><Num>{l.areaSize}</Num> م²</span>
                    {l.bedrooms > 0 && <span className="flex items-center gap-1 text-slate"><BedDouble className="size-3.5" /><Num>{l.bedrooms}</Num> غرف</span>}
                  </div>

                  <p className="mt-2 line-clamp-2 max-w-3xl text-caption leading-6 text-slate">{l.descriptionAr}</p>

                  {l.features.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {l.features.map((f) => <Badge key={f.id}>{f.labelAr}</Badge>)}
                    </div>
                  )}

                  {dups.length > 0 && (
                    <p className="mt-2 text-caption text-slate">
                      مشابه لـ:{" "}
                      {dups.map((d, i) => (
                        <span key={d.id}>
                          {i > 0 && "، "}
                          <Link href={`/admin/listings?tab=all#${d.id}`} className="text-petrol hover:underline">{d.titleAr}</Link> (<Num>{d.referenceCode}</Num>)
                        </span>
                      ))}
                    </p>
                  )}

                  {l.reviewNote && l.reviewState !== "APPROVED" && (
                    <p className="mt-2 text-caption text-flag">ملاحظة المراجعة: {l.reviewNote}</p>
                  )}

                  <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-3">
                    <p className="flex items-center gap-2 text-caption text-slate">
                      <span className="inline-flex items-center gap-1 rounded-s bg-ink/5 px-1.5 py-0.5 text-micro text-ink"><Lock className="size-3" /> خاص</span>
                      المالك: <span className="text-ink">{l.ownerName ?? "غير مُدخل"}</span>
                      {l.ownerPhone && <Num className="text-ink">{fmtPhone(l.ownerPhone)}</Num>}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <form action={toggleFeatured}>
                        <input type="hidden" name="id" value={l.id} />
                        <SubmitButton size="sm" variant="ghost"><Star className="size-4" /> {l.isFeatured ? "إلغاء التمييز" : "تمييز"}</SubmitButton>
                      </form>
                      {l.reviewState !== "APPROVED" && accepted && (
                        <form action={approveListing}>
                          <input type="hidden" name="id" value={l.id} />
                          <SubmitButton size="sm">نشر الإعلان</SubmitButton>
                        </form>
                      )}
                      {l.reviewState !== "NEEDS_EDIT" && (
                        <NoteAction
                          action={reviewListing}
                          fields={{ id: l.id, state: "NEEDS_EDIT" }}
                          label="طلب تعديل"
                          title="طلب تعديل الإعلان"
                          description="سيعود الإعلان للشركة مع ملاحظتك ولن يُنشر حتى يُعدَّل ويُراجع من جديد."
                          submitLabel="إرسال طلب التعديل"
                          placeholder="مثال: الصور لا تطابق العقار، يرجى رفع صور حقيقية."
                        />
                      )}
                      {l.reviewState !== "REJECTED" && (
                        <NoteAction
                          action={reviewListing}
                          fields={{ id: l.id, state: "REJECTED" }}
                          label="رفض"
                          variant="danger"
                          title="رفض الإعلان"
                          description={l.reviewState === "APPROVED" ? "الإعلان منشور حالياً وسيُسحب من السوق فوراً." : "لن يُنشر الإعلان. اكتب سبب الرفض."}
                          submitLabel="تأكيد الرفض"
                        />
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
