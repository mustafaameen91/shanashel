import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArchiveRestore, CalendarCheck, CalendarClock, CheckCircle2, Eye, Inbox, Sparkles, TrendingDown } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, CRM } from "@/lib/session";
import { fmtNum } from "@/lib/money";
import { fmtDate } from "@/lib/format";
import { listingStatusLabel } from "@/lib/labels";
import { Badge, Num, PageHeader, VerifiedSeal, btn } from "@/components/ui";
import { Gallery } from "../Gallery";
import { AgencyNotice } from "../AgencyNotice";
import { ConfirmButton } from "@/components/client";
import { ListingForm } from "../ListingForm";
import { archiveListing, confirmAvailability, restoreListing, updateListing } from "../actions";
import { ACTIVE_FOR_EXPIRY, EXPIRE_DAYS, WARN_DAYS, confirmAge, fmtPrice, reviewText, reviewTone, statusTone } from "../shared";

export default async function EditListingPage({ params, searchParams }: PageProps<"/app/listings/[id]">) {
  const user = await requireAgency(CRM);
  const { id } = await params;
  const { saved } = await searchParams;
  const listing = await prisma.listing.findFirst({
    where: { id, agencyId: user.agencyId },
    include: { images: { orderBy: { sort: "asc" } }, features: { select: { id: true } }, _count: { select: { leads: true, viewings: true } } },
  });
  if (!listing) notFound();
  const archived = listing.status === "ARCHIVED";
  const age = confirmAge(listing);
  const canConfirm = ACTIVE_FOR_EXPIRY.includes(listing.status) || listing.status === "EXPIRED";

  return (
    <>
      <PageHeader
        title={listing.titleAr}
        back={{ href: "/app/listings", label: "الإعلانات" }}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Num className="text-ink">{listing.referenceCode}</Num>
            <Badge tone={statusTone[listing.status]}>{listingStatusLabel[listing.status]}</Badge>
            <Badge tone={reviewTone[listing.reviewState]}>{reviewText[listing.reviewState]}</Badge>
            {listing.isFeatured && <Badge tone="petrol"><Sparkles className="size-3" /> مميّز</Badge>}
            {listing.isVerified && <VerifiedSeal />}
            <span className="flex items-center gap-1 text-caption"><Eye className="size-3.5" /> <Num>{fmtNum(listing.viewsCount)}</Num> مشاهدة</span>
            <span className="text-caption">أُضيف {fmtDate(listing.createdAt)}</span>
          </span>
        }
        actions={
          <>
            <Link href={`/app/leads?listing=${listing.id}`} className={btn("secondary")}>
              <Inbox className="size-4" /> الطلبات <Num className="rounded-full bg-ink/5 px-1.5 text-micro">{listing._count.leads}</Num>
            </Link>
            <Link href={`/app/viewings?listing=${listing.id}`} className={btn("secondary")}>
              <CalendarClock className="size-4" /> المعاينات <Num className="rounded-full bg-ink/5 px-1.5 text-micro">{listing._count.viewings}</Num>
            </Link>
            {canConfirm && (
              <form action={confirmAvailability}>
                <input type="hidden" name="id" value={listing.id} />
                <button className={btn(listing.status === "EXPIRED" || age >= WARN_DAYS ? "primary" : "secondary")}>
                  <CalendarCheck className="size-4" /> {listing.status === "EXPIRED" ? "تأكيد التوفّر وإعادة النشر" : "تأكيد التوفّر"}
                </button>
              </form>
            )}
            {archived ? (
              <ConfirmButton action={restoreListing} fields={{ id: listing.id }} confirm="استعادة الإعلان كمسودة؟" variant="secondary" size="md">
                <ArchiveRestore className="size-4" /> استعادة
              </ConfirmButton>
            ) : (
              <ConfirmButton action={archiveListing} fields={{ id: listing.id }} confirm="أرشفة هذا الإعلان؟ سيختفي من شناشيل ومن قائمة الإعلانات الفعّالة." size="md">
                أرشفة
              </ConfirmButton>
            )}
          </>
        }
      />

      <AgencyNotice status={user.agency.status} />
      {listing.status === "EXPIRED" ? (
        <p role="alert" className="mb-5 flex items-center gap-2 rounded-m border border-flag/25 bg-flag/[0.06] px-4 py-3 text-body text-flag">
          <AlertTriangle className="size-4 shrink-0" /> انتهى الإعلان لأن توفّره لم يُؤكَّد خلال <Num>{EXPIRE_DAYS}</Num> يوماً. أكّد التوفّر ليعود متاحاً.
        </p>
      ) : canConfirm && age >= WARN_DAYS ? (
        <p role="alert" className="mb-5 flex items-center gap-2 rounded-m border border-flag/25 bg-flag/[0.06] px-4 py-3 text-body text-flag">
          <AlertTriangle className="size-4 shrink-0" /> آخر تأكيد للتوفّر قبل <Num>{age}</Num> يوماً. أكّده قبل مرور <Num>{EXPIRE_DAYS}</Num> يوماً وإلا ينتهي الإعلان تلقائياً.
        </p>
      ) : null}
      {listing.previousPrice != null && listing.priceChangedAt && (
        <p className="mb-5 flex items-center gap-2 text-caption text-slate">
          <TrendingDown className="size-4 text-petrol" /> تغيّر السعر من <Num className="line-through">{fmtPrice(listing.previousPrice, listing.priceCurrency)}</Num> في <Num>{fmtDate(listing.priceChangedAt)}</Num>
        </p>
      )}
      {saved && (
        <p role="status" className="mb-5 flex items-center gap-2 rounded-m border border-gain/25 bg-gain/[0.06] px-4 py-3 text-body text-gain">
          <CheckCircle2 className="size-4 shrink-0" /> تم إنشاء الإعلان وإرساله لمراجعة شناشيل. أضف صور العقار الآن.
        </p>
      )}
      {listing.reviewState === "NEEDS_EDIT" && (
        <div role="alert" className="mb-5 flex gap-3 rounded-m border border-flag/25 bg-flag/[0.06] px-4 py-3 text-flag">
          <AlertTriangle className="mt-0.5 size-5 shrink-0" />
          <div>
            <p className="font-medium">طلبت شناشيل تعديل هذا الإعلان</p>
            <p className="text-caption">{listing.reviewNote ?? "راجع بيانات الإعلان ثم احفظه لإعادة إرساله."}</p>
          </div>
        </div>
      )}
      {listing.reviewState === "REJECTED" && listing.reviewNote && (
        <div role="alert" className="mb-5 flex gap-3 rounded-m border border-flag/25 bg-flag/[0.06] px-4 py-3 text-flag">
          <AlertTriangle className="mt-0.5 size-5 shrink-0" />
          <p className="text-caption"><span className="font-medium">سبب الرفض: </span>{listing.reviewNote}</p>
        </div>
      )}

      <div className="mb-6">
        <Gallery listingId={listing.id} images={listing.images} legacyCover={listing.imageUrl} editable={!archived} />
      </div>
      <ListingForm action={updateListing} listing={listing} featureIds={listing.features.map((f) => f.id)} submitLabel="حفظ التعديلات" />
    </>
  );
}
