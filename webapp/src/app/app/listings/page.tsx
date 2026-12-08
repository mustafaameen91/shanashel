import Link from "next/link";
import type { Prisma, ListingStatus, ReviewState, Purpose } from "@prisma/client";
import { AlertTriangle, Bath, BedDouble, Building2, CalendarCheck, Eye, Hourglass, Inbox, Plus, Ruler, Search, Send, Sparkles, X } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, CRM } from "@/lib/session";
import { fmtNum } from "@/lib/money";
import { listingStatusLabel, purposeLabel, reviewStateLabel } from "@/lib/labels";
import { Badge, Card, EmptyState, Input, LinkButton, Num, PageHeader, Select, Stat, VerifiedSeal, btn } from "@/components/ui";
import { ACTIVE_FOR_EXPIRY, WARN_DAYS, confirmAge, fmtPrice, reviewText, reviewTone } from "./shared";
import { StatusSelect } from "./StatusSelect";
import { AgencyNotice } from "./AgencyNotice";
import { confirmAvailability } from "./actions";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function ListingsPage({ searchParams }: PageProps<"/app/listings">) {
  const user = await requireAgency(CRM);
  const sp = await searchParams;
  const purpose = one(sp.purpose) as Purpose | "";
  const status = one(sp.status) as ListingStatus | "";
  const review = one(sp.review) as ReviewState | "";
  const q = one(sp.q).trim();
  const type = one(sp.type).trim();
  const a = user.agencyId;

  const where: Prisma.ListingWhereInput = {
    agencyId: a,
    status: status && status in listingStatusLabel ? status : { not: "ARCHIVED" },
    ...(purpose in purposeLabel ? { purpose: purpose as Purpose } : {}),
    ...(review in reviewStateLabel ? { reviewState: review as ReviewState } : {}),
    ...(type ? { propertyTypeAr: type } : {}),
    ...(q ? { OR: [{ titleAr: { contains: q } }, { referenceCode: { contains: q } }, { districtAr: { contains: q } }] } : {}),
  };
  const live = { agencyId: a, status: { not: "ARCHIVED" as const } };

  const [listings, published, pending, needsEdit, views, totalLive, types] = await Promise.all([
    prisma.listing.findMany({ where, orderBy: { createdAt: "desc" }, include: { _count: { select: { leads: true } } } }),
    prisma.listing.count({ where: { ...live, reviewState: "APPROVED" } }),
    prisma.listing.count({ where: { ...live, reviewState: "PENDING" } }),
    prisma.listing.count({ where: { ...live, reviewState: "NEEDS_EDIT" } }),
    prisma.listing.aggregate({ where: live, _sum: { viewsCount: true } }),
    prisma.listing.count({ where: live }),
    prisma.propertyType.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { labelAr: true } }),
  ]);
  const filtered = Boolean(purpose || status || review || q || type);

  return (
    <>
      <PageHeader
        title="الإعلانات"
        description="إعلانات شركتك على منصة شناشيل. كل إعلان جديد أو تعديل على السعر والعنوان والوصف يُراجع من شناشيل قبل النشر."
        actions={
          <LinkButton href="/app/listings/new">
            <Plus className="size-4" /> إعلان جديد
          </LinkButton>
        }
      />

      <AgencyNotice status={user.agency.status} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="منشورة على شناشيل" value={<Num>{published}</Num>} hint={<>من <Num>{totalLive}</Num> إعلان</>} icon={Send} />
        <Stat label="بانتظار المراجعة" value={<Num>{pending}</Num>} hint="تراجعها شناشيل عادةً خلال يوم عمل" icon={Hourglass} />
        <Stat
          label="تحتاج تعديل"
          value={<Num className={needsEdit ? "text-flag" : undefined}>{needsEdit}</Num>}
          hint={needsEdit ? "راجع ملاحظة شناشيل وعدّل الإعلان" : "لا ملاحظات معلّقة"}
          icon={AlertTriangle}
        />
        <Stat label="إجمالي المشاهدات" value={<Num>{fmtNum(views._sum.viewsCount)}</Num>} hint="على كل الإعلانات الفعّالة" icon={Eye} />
      </div>

      <form className="mt-6 flex flex-wrap items-end gap-2 rounded-m border border-line bg-surface p-3" role="search">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate" />
          <Input name="q" defaultValue={q} placeholder="ابحث بالعنوان أو المنطقة أو الرمز SHN" className="ps-9" aria-label="بحث" />
        </div>
        <div className="w-36"><Select name="type" defaultValue={type} placeholder="كل الأنواع" aria-label="نوع العقار"
          options={types.map((t) => ({ value: t.labelAr, label: t.labelAr }))} /></div>
        <div className="w-36"><Select name="purpose" defaultValue={purpose} placeholder="كل الأغراض" aria-label="الغرض"
          options={Object.entries(purposeLabel).map(([value, label]) => ({ value, label }))} /></div>
        <div className="w-36"><Select name="status" defaultValue={status} placeholder="كل الحالات" aria-label="الحالة"
          options={Object.entries(listingStatusLabel).map(([value, label]) => ({ value, label }))} /></div>
        <div className="w-48"><Select name="review" defaultValue={review} placeholder="كل حالات المراجعة" aria-label="حالة المراجعة"
          options={Object.entries(reviewText).map(([value, label]) => ({ value, label }))} /></div>
        <button className={btn("secondary")}>تطبيق</button>
        {filtered && (
          <Link href="/app/listings" className={btn("ghost")}>
            <X className="size-4" /> مسح
          </Link>
        )}
      </form>

      {filtered && (
        <p className="mt-3 text-caption text-slate">
          <Num>{listings.length}</Num> نتيجة
        </p>
      )}

      {listings.length === 0 ? (
        <Card className="mt-4">
          {filtered ? (
            <EmptyState icon={Search} title="لا إعلانات تطابق البحث" description="جرّب تغيير الفلاتر أو امسحها لعرض كل الإعلانات."
              action={<LinkButton href="/app/listings" variant="secondary">مسح الفلاتر</LinkButton>} />
          ) : (
            <EmptyState icon={Building2} title="لم تنشر أي إعلان بعد" description="أضف أول عقار لشركتك، وبعد مراجعة شناشيل يظهر للباحثين في بغداد."
              action={<LinkButton href="/app/listings/new"><Plus className="size-4" /> إضافة أول إعلان</LinkButton>} />
          )}
        </Card>
      ) : (
        <ul className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3 min-[1600px]:grid-cols-4">
          {listings.map((l) => (
            <li key={l.id} className="flex h-full flex-col overflow-hidden rounded-m border border-line bg-surface transition-colors hover:border-petrol/40">
              <Link href={`/app/listings/${l.id}`} className="group flex flex-1 flex-col">
                <div className="relative p-2 pb-0">
                  {l.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={l.imageUrl} alt="" loading="lazy" className="aspect-[3/2] w-full rounded-m object-cover" />
                  ) : (
                    <div className="grid aspect-[3/2] w-full place-items-center rounded-m bg-paper text-slate">
                      <Building2 className="size-8" strokeWidth={1.5} />
                    </div>
                  )}
                  <div className="absolute start-4 top-4 flex gap-1.5">
                    <Badge className="bg-surface/95 text-ink shadow-float backdrop-blur">{purposeLabel[l.purpose]}</Badge>
                    {l.isFeatured && <Badge tone="petrol" className="bg-surface/95 shadow-float backdrop-blur"><Sparkles className="size-3" /> مميّز</Badge>}
                    {l.photoCount > 1 && <Badge className="bg-surface/95 text-ink shadow-float backdrop-blur"><Num>{l.photoCount}</Num> صور</Badge>}
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-display text-title font-semibold text-ink">
                      <Num>{fmtPrice(l.priceAmount, l.priceCurrency)}</Num>
                      {l.purpose === "RENT" && <span className="ms-1 text-caption font-normal text-slate">/ شهرياً</span>}
                    </p>
                    {l.isVerified && <VerifiedSeal />}
                  </div>
                  <h2 className="mt-1 line-clamp-1 font-medium text-ink group-hover:text-petrol">{l.titleAr}</h2>
                  <p className="text-caption text-slate">{l.districtAr}، {l.cityAr} · {l.propertyTypeAr}</p>

                  <dl className="mt-3 flex items-center gap-4 text-caption text-ink">
                    {l.bedrooms > 0 && (
                      <div className="flex items-center gap-1.5"><BedDouble className="size-4 text-slate" strokeWidth={1.75} /><dt className="sr-only">غرف</dt><dd><Num>{l.bedrooms}</Num> غرف</dd></div>
                    )}
                    {l.bathrooms > 0 && (
                      <div className="flex items-center gap-1.5"><Bath className="size-4 text-slate" strokeWidth={1.75} /><dt className="sr-only">حمامات</dt><dd><Num>{l.bathrooms}</Num> حمام</dd></div>
                    )}
                    <div className="flex items-center gap-1.5"><Ruler className="size-4 text-slate" strokeWidth={1.75} /><dt className="sr-only">المساحة</dt><dd><Num>{fmtNum(l.areaSize)}</Num> م²</dd></div>
                  </dl>

                  {l.reviewState === "NEEDS_EDIT" && (
                    <p className="mt-3 flex gap-1.5 rounded-s bg-flag/[0.07] px-2.5 py-2 text-caption text-flag">
                      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                      <span><span className="font-medium">ملاحظة شناشيل: </span>{l.reviewNote ?? "يحتاج الإعلان إلى تعديل قبل النشر."}</span>
                    </p>
                  )}

                  <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-caption text-slate">
                    <span className="flex items-center gap-2">
                      <Num className="text-ink">{l.referenceCode}</Num>
                      <span className="flex items-center gap-1" title="المشاهدات"><Eye className="size-3.5" /> <Num>{fmtNum(l.viewsCount)}</Num></span>
                      <span className="flex items-center gap-1" title="الطلبات"><Inbox className="size-3.5" /> <Num>{l._count.leads}</Num></span>
                    </span>
                    <Badge tone={reviewTone[l.reviewState]}>{reviewText[l.reviewState]}</Badge>
                  </div>
                </div>
              </Link>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5">
                <StatusSelect id={l.id} value={l.status} />
                {(ACTIVE_FOR_EXPIRY.includes(l.status) || l.status === "EXPIRED") && (() => {
                  const age = confirmAge(l);
                  const due = l.status === "EXPIRED" || age >= WARN_DAYS;
                  return (
                    <form action={confirmAvailability} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={l.id} />
                      {due && <Badge tone="flag">{l.status === "EXPIRED" ? "منتهي" : "يحتاج تأكيد"}</Badge>}
                      <button className={btn(due ? "primary" : "ghost", "sm")} title={`آخر تأكيد قبل ${age} يوم`}>
                        <CalendarCheck className="size-3.5" /> تأكيد التوفّر
                      </button>
                    </form>
                  );
                })()}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
