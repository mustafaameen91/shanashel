import Link from "next/link";
import { Camera, ExternalLink, MapPin, MapPinCheck } from "lucide-react";
import type { VerificationStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { ago, fmtDateTime } from "@/lib/format";
import { Badge, EmptyState, Num, PageHeader, Tabs, VerifiedSeal } from "@/components/ui";
import { ConfirmButton, SubmitButton } from "@/components/client";
import { decideVerification } from "./actions";

const TABS: { key: string; label: string; status: VerificationStatus }[] = [
  { key: "pending", label: "بانتظار المراجعة", status: "PENDING" },
  { key: "approved", label: "موثَّقة", status: "APPROVED" },
  { key: "rejected", label: "مرفوضة", status: "REJECTED" },
];

export default async function VerificationsPage({ searchParams }: PageProps<"/admin/verifications">) {
  await requireAdmin();
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.tab) ?? TABS[0];

  const [groups, items] = await Promise.all([
    prisma.verification.groupBy({ by: ["status"], _count: true }),
    prisma.verification.findMany({
      where: { status: tab.status },
      orderBy: { capturedAt: tab.status === "PENDING" ? "asc" : "desc" },
      take: 100,
      include: {
        agent: { select: { name: true } },
        photos: { select: { id: true, url: true } },
        listing: { select: { id: true, titleAr: true, imageUrl: true, districtAr: true, referenceCode: true, agency: { select: { id: true, nameAr: true } } } },
      },
    }),
  ]);
  const count = (s: VerificationStatus) => groups.find((g) => g.status === s)?._count ?? 0;

  return (
    <>
      <PageHeader title="التوثيق الميداني" description="زيارات موقعية التقطها وكلاء الشركات بالموقع الجغرافي والصور. الاعتماد يمنح الإعلان ختم التوثيق." />
      <Tabs active={tab.key} items={TABS.map((t) => ({ key: t.key, label: t.label, href: `/admin/verifications?tab=${t.key}`, count: count(t.status) }))} />

      {items.length === 0 ? (
        <div className="rounded-m border border-line bg-surface">
          <EmptyState icon={MapPinCheck} title={tab.status === "PENDING" ? "لا توثيقات بانتظار المراجعة" : "لا توجد توثيقات هنا"} description="عندما يلتقط وكيل زيارة ميدانية من التطبيق تظهر هنا للمراجعة." />
        </div>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {items.map((v) => {
            const coords = `${v.lat.toFixed(5)},${v.lng.toFixed(5)}`;
            return (
              <li key={v.id} className="flex flex-col overflow-hidden rounded-m border border-line bg-surface">
                <div className="flex gap-4 p-4">
                  {v.listing.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={v.listing.imageUrl} alt="" className="h-24 w-32 shrink-0 rounded-s object-cover" />
                  ) : (
                    <span className="h-24 w-32 shrink-0 rounded-s bg-paper" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink">{v.listing.titleAr}</p>
                    <p className="mt-0.5 text-caption text-slate">
                      <Link href={`/admin/agencies/${v.listing.agency.id}`} className="text-petrol hover:underline">{v.listing.agency.nameAr}</Link>
                      {" · "}{v.listing.districtAr}{" · "}<Num>{v.listing.referenceCode}</Num>
                    </p>
                    <div className="mt-2">
                      {v.status === "APPROVED" ? <VerifiedSeal /> : v.status === "REJECTED" ? <Badge tone="flag">مرفوض</Badge> : <Badge tone="warn">بانتظار المراجعة</Badge>}
                    </div>
                  </div>
                </div>

                <dl className="grid grid-cols-3 gap-px border-y border-line bg-line text-caption">
                  <div className="bg-paper/50 px-4 py-2.5">
                    <dt className="text-slate">الوكيل</dt>
                    <dd className="mt-0.5 truncate font-medium text-ink">{v.agent.name}</dd>
                  </div>
                  <div className="bg-paper/50 px-4 py-2.5">
                    <dt className="text-slate">وقت الالتقاط</dt>
                    <dd className="mt-0.5 font-medium text-ink"><bdi>{fmtDateTime(v.capturedAt)}</bdi></dd>
                  </div>
                  <div className="bg-paper/50 px-4 py-2.5">
                    <dt className="text-slate">الصور</dt>
                    <dd className="mt-0.5 flex items-center gap-1 font-medium text-ink"><Camera className="size-3.5 text-slate" /><Num>{v.photoCount}</Num> صورة</dd>
                  </div>
                </dl>

                {v.photos.length > 0 ? (
                  <div className="grid grid-cols-4 gap-1.5 border-b border-line p-3 sm:grid-cols-6">
                    {v.photos.map((p, i) => (
                      <a key={p.id} href={p.url} target="_blank" rel="noopener noreferrer" aria-label={`صورة التوثيق ${i + 1}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.url} alt="" loading="lazy" className="aspect-square w-full rounded-s object-cover transition-opacity hover:opacity-85" />
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="border-b border-line px-4 py-3 text-caption text-slate">لم تُرفع صور مع هذا التوثيق.</p>
                )}

                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <a href={`https://maps.google.com/?q=${coords}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-caption text-petrol hover:underline">
                    <MapPin className="size-4" />
                    <Num>{coords}</Num>
                    <ExternalLink className="size-3.5" />
                  </a>
                  {v.status === "PENDING" ? (
                    <div className="flex gap-2">
                      <ConfirmButton action={decideVerification} fields={{ id: v.id, decision: "reject" }} confirm="رفض هذا التوثيق؟ لن يحصل الإعلان على ختم التوثيق.">
                        رفض
                      </ConfirmButton>
                      <form action={decideVerification}>
                        <input type="hidden" name="id" value={v.id} />
                        <input type="hidden" name="decision" value="approve" />
                        <SubmitButton size="sm">اعتماد التوثيق</SubmitButton>
                      </form>
                    </div>
                  ) : (
                    <span className="text-micro text-slate">التُقط {ago(v.capturedAt)}</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
