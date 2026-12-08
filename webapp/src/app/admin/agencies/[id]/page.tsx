import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarPlus, CheckCircle2, FileText, Home, MessageSquareWarning, Users } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { ago, fmtDate, fmtPhone } from "@/lib/format";
import { fmtIqd, fmtUsd } from "@/lib/money";
import { agencyStatusLabel, purposeLabel, reviewStateLabel, roleLabel } from "@/lib/labels";
import { Avatar, Badge, Card, EmptyState, Num, PageHeader, Stat, VerifiedSeal, cx } from "@/components/ui";
import { SubmitButton } from "@/components/client";
import { NoteAction } from "../../NoteAction";
import { acceptAgency, changePlan, extendTrial, reviewAgency } from "../actions";
import { DOC_TYPES, planLabel } from "@/lib/onboarding";
import { PlanSelect } from "./PlanSelect";
import { agencyTone } from "../status";
import { reviewTone } from "../../listings/tones";

export default async function AgencyDetail({ params }: PageProps<"/admin/agencies/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const agency = await prisma.agency.findUnique({
    where: { id },
    include: {
      users: { orderBy: [{ role: "asc" }, { name: "asc" }] },
      listings: { orderBy: { createdAt: "desc" }, take: 6 },
      documents: { orderBy: { uploadedAt: "asc" } },
      _count: { select: { users: true, listings: true, leads: true } },
    },
  });
  if (!agency) notFound();

  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const [published, leadsMonth, sales] = await Promise.all([
    prisma.listing.count({ where: { agencyId: id, reviewState: "APPROVED" } }),
    prisma.lead.count({ where: { agencyId: id, createdAt: { gte: monthStart } } }),
    prisma.sale.count({ where: { agencyId: id, status: "CONFIRMED" } }),
  ]);

  const s = agency.status;
  const noteTone = s === "ACCEPTED" ? "border-line bg-paper/60" : "border-flag/20 bg-flag/[0.04]";

  return (
    <>
      <PageHeader
        back={{ href: "/admin/agencies", label: "الشركات" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {agency.nameAr}
            <Badge tone={agencyTone[s]}>{agencyStatusLabel[s]}</Badge>
          </span>
        }
        description={<>سُجّلت في <bdi>{fmtDate(agency.createdAt)}</bdi>{agency.appliedAt && <> · أرسلت الطلب في <bdi>{fmtDate(agency.appliedAt)}</bdi></>} · الخطة: {planLabel[agency.plan] ?? agency.plan}</>}
        actions={
          <>
            {(s === "UNDER_REVIEW" || s === "NEEDS_COMPLETION" || s === "REJECTED") && (
              <form action={acceptAgency}>
                <input type="hidden" name="id" value={agency.id} />
                <SubmitButton size="sm"><CheckCircle2 className="size-4" /> قبول الشركة</SubmitButton>
              </form>
            )}
            {(s === "UNDER_REVIEW" || s === "REJECTED") && (
              <NoteAction
                action={reviewAgency}
                fields={{ id: agency.id, status: "NEEDS_COMPLETION" }}
                label="طلب استكمال"
                title="طلب استكمال البيانات"
                description="حدّد ما الذي ينقص ملف الشركة. ستظهر الملاحظة لمالك الشركة."
                submitLabel="إرسال طلب الاستكمال"
                placeholder="مثال: نحتاج صورة إجازة ممارسة المهنة سارية المفعول."
              />
            )}
            {(s === "UNDER_REVIEW" || s === "NEEDS_COMPLETION") && (
              <NoteAction
                action={reviewAgency}
                fields={{ id: agency.id, status: "REJECTED" }}
                label="رفض"
                variant="danger"
                title="رفض طلب الشركة"
                description="لن تتمكن الشركة من نشر الإعلانات. اكتب سبب الرفض."
                submitLabel="تأكيد الرفض"
              />
            )}
            {s === "ACCEPTED" && (
              <NoteAction
                action={reviewAgency}
                fields={{ id: agency.id, status: "SUSPENDED" }}
                label="إيقاف الشركة"
                variant="danger"
                title={`إيقاف ${agency.nameAr}`}
                description="سيُمنع جميع موظفي الشركة من الدخول فوراً وتختفي إعلاناتها من السوق حتى إعادة التفعيل. اكتب سبب الإيقاف."
                submitLabel="تأكيد الإيقاف"
              />
            )}
            {s === "SUSPENDED" && (
              <form action={acceptAgency}>
                <input type="hidden" name="id" value={agency.id} />
                <input type="hidden" name="reactivate" value="1" />
                <SubmitButton size="sm">إعادة تفعيل</SubmitButton>
              </form>
            )}
          </>
        }
      />

      {agency.reviewNote && (
        <div className={cx("mb-6 flex gap-3 rounded-m border p-4", noteTone)}>
          <MessageSquareWarning className="mt-0.5 size-5 shrink-0 text-flag" strokeWidth={1.75} />
          <div>
            <p className="text-caption font-medium text-ink">ملاحظة المراجعة</p>
            <p className="mt-0.5 text-body text-ink">{agency.reviewNote}</p>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="أعضاء الفريق" value={<Num>{agency._count.users}</Num>} icon={Users} />
        <Stat label="الإعلانات" value={<Num>{agency._count.listings}</Num>} hint={<><Num>{published}</Num> منشور</>} icon={Home} />
        <Stat label="الطلبات" value={<Num>{agency._count.leads}</Num>} hint={<>+<Num>{leadsMonth}</Num> هذا الشهر</>} icon={FileText} />
        <Stat label="صفقات مؤكدة" value={<Num>{sales}</Num>} hint="العدد فقط، بدون مبالغ" icon={CheckCircle2} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_1.4fr]">
        <div className="space-y-6">
          <Card title="بيانات الشركة">
            <dl className="grid grid-cols-[110px_1fr] gap-x-4 gap-y-3 text-body">
              <dt className="text-caption text-slate">الهاتف</dt>
              <dd><Num>{fmtPhone(agency.phone)}</Num></dd>
              <dt className="text-caption text-slate">رقم الإجازة</dt>
              <dd>{agency.licenseNumber ? <Num>{agency.licenseNumber}</Num> : <span className="text-flag">غير مُدخل</span>}</dd>
              <dt className="text-caption text-slate">العنوان</dt>
              <dd>{agency.addressAr ?? <span className="text-slate">غير مُدخل</span>}</dd>
              <dt className="text-caption text-slate">أوقات الدوام</dt>
              <dd>{agency.hoursAr ?? <span className="text-slate">غير مُدخل</span>}</dd>
              <dt className="text-caption text-slate">مناطق الخدمة</dt>
              <dd>{agency.serviceAreasAr ?? <span className="text-slate">غير مُدخل</span>}</dd>
              <dt className="text-caption text-slate">الموقع</dt>
              <dd>{agency.websiteUrl ? <a href={agency.websiteUrl} target="_blank" rel="noopener noreferrer" className="text-petrol hover:underline"><bdi>{agency.websiteUrl}</bdi></a> : <span className="text-slate">غير مُدخل</span>}</dd>
              <dt className="text-caption text-slate">مهلة الرد</dt>
              <dd><Num>{agency.defaultSlaMin}</Num> دقيقة</dd>
            </dl>
            {agency.descriptionAr && <p className="mt-4 border-t border-line pt-4 text-body leading-7 text-slate">{agency.descriptionAr}</p>}
          </Card>

          <Card title={<>المستندات <Num className="text-caption font-normal text-slate">({agency.documents.length})</Num></>} bodyClassName="p-0!">
            {agency.documents.length === 0 ? (
              <EmptyState icon={FileText} title="لم تُرفق مستندات" description="اطلب من الشركة استكمال المستندات قبل القبول." />
            ) : (
              <ul className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3">
                {agency.documents.map((d) => (
                  <li key={d.id}>
                    <a href={d.url} target="_blank" rel="noopener noreferrer" className="group block overflow-hidden rounded-s border border-line hover:border-petrol/40">
                      {d.url.endsWith(".pdf") ? (
                        <span className="grid aspect-[4/3] place-items-center bg-paper text-slate"><FileText className="size-8" strokeWidth={1.5} /><span className="text-micro">PDF</span></span>
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={d.url} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
                      )}
                      <span className="block truncate px-2 py-1.5 text-caption text-ink group-hover:text-petrol">{DOC_TYPES[d.type as keyof typeof DOC_TYPES] ?? d.type}</span>
                      <span className="block px-2 pb-1.5 text-micro text-slate"><Num>{fmtDate(d.uploadedAt)}</Num></span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="الاشتراك">
            <dl className="grid grid-cols-[110px_1fr] items-center gap-x-4 gap-y-3 text-body">
              <dt className="text-caption text-slate">الخطة</dt>
              <dd><PlanSelect id={agency.id} plan={agency.plan} action={changePlan} options={Object.entries(planLabel).map(([value, label]) => ({ value, label }))} /></dd>
              <dt className="text-caption text-slate">نهاية التجربة</dt>
              <dd className="flex flex-wrap items-center gap-3">
                {agency.trialEndsAt ? <Num>{fmtDate(agency.trialEndsAt)}</Num> : <span className="text-slate">لم تبدأ</span>}
                <form action={extendTrial}>
                  <input type="hidden" name="id" value={agency.id} />
                  <SubmitButton variant="secondary" size="sm"><CalendarPlus className="size-4" /> تمديد 14 يوماً</SubmitButton>
                </form>
              </dd>
            </dl>
            <p className="mt-4 border-t border-line pt-3 text-caption text-slate">الفوترة يدوية: سجّل هنا الخطة المتفق عليها مع الشركة بعد استلام الدفعة.</p>
          </Card>

          <Card title="الفريق" bodyClassName="p-0!">
            {agency.users.length === 0 ? (
              <EmptyState icon={Users} title="لا يوجد أعضاء" description="لم يُضف أي حساب لهذه الشركة بعد." />
            ) : (
              <ul className="divide-y divide-line">
                {agency.users.map((u) => (
                  <li key={u.id} className="flex items-center gap-3 px-5 py-3">
                    <Avatar name={u.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-ink">{u.name}</p>
                      <p className="text-caption text-slate">{roleLabel[u.role]} · <Num>{fmtPhone(u.phone)}</Num></p>
                    </div>
                    {!u.isActive && <Badge tone="flag">معطّل</Badge>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card
          title="أحدث الإعلانات"
          actions={<Link href="/admin/listings?tab=all" className="text-caption text-petrol hover:underline">صف المراجعة</Link>}
          bodyClassName="p-0!"
        >
          {agency.listings.length === 0 ? (
            <EmptyState icon={Home} title="لا إعلانات بعد" description="إعلانات الشركة ستظهر هنا بعد إضافتها." />
          ) : (
            <ul className="divide-y divide-line">
              {agency.listings.map((l) => (
                <li key={l.id} className="flex items-center gap-4 px-5 py-3">
                  {l.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={l.imageUrl} alt="" className="h-12 w-16 shrink-0 rounded-s object-cover" />
                  ) : (
                    <span className="grid h-12 w-16 shrink-0 place-items-center rounded-s bg-paper text-slate"><Home className="size-4" /></span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 truncate font-medium text-ink">
                      {l.titleAr} {l.isVerified && <VerifiedSeal />}
                    </p>
                    <p className="text-caption text-slate">
                      {l.propertyTypeAr} · {purposeLabel[l.purpose]} · {l.districtAr} ·{" "}
                      <Num>{l.priceCurrency === "USD" ? fmtUsd(l.priceAmount) : fmtIqd(l.priceAmount)}</Num>
                    </p>
                  </div>
                  <div className="text-end">
                    <Badge tone={reviewTone[l.reviewState]}>{reviewStateLabel[l.reviewState]}</Badge>
                    <p className="mt-1 text-micro text-slate">{ago(l.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
