import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, ArrowLeft, CheckCircle2, Clock, FileText, LogOut, Trash2, XCircle } from "lucide-react";
import { prisma } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { fmtDate } from "@/lib/format";
import { DOC_TYPES, TRIAL_DAYS } from "@/lib/onboarding";
import { agencyStatusLabel } from "@/lib/labels";
import { Badge, Card, EmptyState, LinkButton, Num, btn } from "@/components/ui";
import { ConfirmButton } from "@/components/client";
import { signOut } from "../login/actions";
import { ApplyForm } from "./ApplyForm";
import { UploadField } from "./UploadField";
import { removeDocument, uploadApplicationLogo, uploadDocument } from "./actions";

/** Whole days until a date (0 when past). */
const daysUntil = (d: Date) => Math.max(0, Math.ceil((d.getTime() - Date.now()) / 86_400_000));
const DOC_ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf";

export default async function ApplyPage({ searchParams }: PageProps<"/apply">) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.role !== "AGENCY_OWNER" || !user.agency) redirect(user.role === "ADMIN" ? "/admin" : "/app");
  const agency = user.agency;
  if (agency.status === "ACCEPTED") redirect("/app");
  if (agency.status === "SUSPENDED") redirect("/login?e=suspended");
  const { sent } = await searchParams;
  const docs = await prisma.agencyDocument.findMany({ where: { agencyId: agency.id }, orderBy: { uploadedAt: "asc" } });
  const s = agency.status;
  const editable = s === "DRAFT" || s === "NEEDS_COMPLETION";
  const daysLeft = agency.trialEndsAt ? daysUntil(agency.trialEndsAt) : TRIAL_DAYS;

  return (
    <main className="min-h-screen bg-paper">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-horizontal-color.png" alt="شناشيل" className="h-8 w-auto" />
          <form action={signOut}>
            <button className={btn("ghost", "sm")}><LogOut className="size-4" /> تسجيل الخروج</button>
          </form>
        </div>
      </header>

      <div className="mx-auto max-w-4xl space-y-6 px-6 py-10">
        <div>
          <h1 className="text-displayS font-bold text-ink">
            {editable ? "طلب انضمام شركتك" : agency.nameAr}
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-2 text-bodyL text-slate">
            {editable
              ? `أكمل بيانات الشركة وأرفق مستنداتها. بعد الإرسال تعمل الشركة فوراً على تجربة مجانية لمدة ${TRIAL_DAYS} يوماً.`
              : <>حالة الطلب: <Badge tone={s === "REJECTED" ? "flag" : "warn"}>{agencyStatusLabel[s]}</Badge></>}
          </p>
        </div>

        {(s === "UNDER_REVIEW" || sent) && s !== "NEEDS_COMPLETION" && s !== "REJECTED" && (
          <Card>
            <div className="flex gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-petrol/10 text-petrol">
                {sent ? <CheckCircle2 className="size-5" /> : <Clock className="size-5" />}
              </span>
              <div className="min-w-0">
                <p className="font-display text-title font-semibold text-ink">{sent ? "وصلنا طلبك" : "طلبك قيد المراجعة"}</p>
                <p className="mt-1 text-body text-slate">
                  يراجع فريق شناشيل بيانات الشركة ومستنداتها عادةً خلال يوم عمل. خلال المراجعة يعمل نظام إدارة العملاء والمالية بالكامل،
                  أما إعلاناتك فلا تظهر في سوق شناشيل حتى تُقبل الشركة.
                </p>
                <p className="mt-3 text-caption text-slate">
                  التجربة المجانية: متبقٍ <Num className="font-medium text-ink">{daysLeft}</Num> يوماً
                  {agency.trialEndsAt && <> (تنتهي <Num>{fmtDate(agency.trialEndsAt)}</Num>)</>}
                </p>
                <LinkButton href="/app" className="mt-5">الدخول إلى لوحة الشركة <ArrowLeft className="size-4" /></LinkButton>
              </div>
            </div>
          </Card>
        )}

        {s === "NEEDS_COMPLETION" && (
          <div role="alert" className="flex gap-3 rounded-m border border-flag/25 bg-flag/[0.06] p-4 text-flag">
            <AlertTriangle className="mt-0.5 size-5 shrink-0" />
            <div>
              <p className="font-medium">طلب فريق شناشيل استكمال بعض البيانات</p>
              <p className="mt-1 text-body text-ink">{agency.reviewNote ?? "راجع البيانات والمستندات ثم أعد إرسال الطلب."}</p>
              <Link href="/app" className="mt-2 inline-block text-caption text-petrol hover:underline">الدخول إلى لوحة الشركة</Link>
            </div>
          </div>
        )}

        {s === "REJECTED" && (
          <Card>
            <div className="flex gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-flag/10 text-flag"><XCircle className="size-5" /></span>
              <div>
                <p className="font-display text-title font-semibold text-ink">لم يُقبل طلب الانضمام</p>
                <p className="mt-1 text-body text-ink">{agency.reviewNote ?? "لم يذكر فريق المراجعة سبباً."}</p>
                <p className="mt-2 text-caption text-slate">لن تظهر إعلانات الشركة في السوق. للاستفسار تواصل مع إدارة شناشيل.</p>
                <LinkButton href="/app" variant="secondary" className="mt-5">الدخول إلى لوحة الشركة</LinkButton>
              </div>
            </div>
          </Card>
        )}

        <div className="grid items-start gap-6 lg:grid-cols-[1fr_320px]">
          {editable ? (
            <ApplyForm
              firstTime={s === "DRAFT"}
              values={{
                nameAr: agency.nameAr, descriptionAr: agency.descriptionAr ?? "", phone: agency.phone?.replace(/^\+964/, "0") ?? "",
                licenseNumber: agency.licenseNumber ?? "", addressAr: agency.addressAr ?? "", hoursAr: agency.hoursAr ?? "",
                serviceAreasAr: agency.serviceAreasAr ?? "", websiteUrl: agency.websiteUrl ?? "",
              }}
            />
          ) : (
            <Card title="بيانات الطلب">
              <dl className="grid grid-cols-[120px_1fr] gap-x-4 gap-y-3 text-body">
                {([
                  ["الهاتف", agency.phone?.replace(/^\+964/, "0")], ["رقم الإجازة", agency.licenseNumber], ["العنوان", agency.addressAr],
                  ["أوقات الدوام", agency.hoursAr], ["مناطق الخدمة", agency.serviceAreasAr], ["الموقع", agency.websiteUrl],
                ] as const).map(([k, val]) => (
                  <div key={k} className="contents">
                    <dt className="text-caption text-slate">{k}</dt>
                    <dd>{val ? <bdi>{val}</bdi> : <span className="text-slate">غير مُدخل</span>}</dd>
                  </div>
                ))}
                {agency.appliedAt && (<><dt className="text-caption text-slate">أُرسل في</dt><dd><Num>{fmtDate(agency.appliedAt)}</Num></dd></>)}
              </dl>
            </Card>
          )}

          <div className="space-y-6">
            <Card title="شعار الشركة">
              <div className="flex items-center gap-4">
                {agency.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={agency.logoUrl} alt="شعار الشركة" className="size-16 rounded-m border border-line object-contain" />
                ) : (
                  <span className="grid size-16 place-items-center rounded-m border border-dashed border-line text-micro text-slate">بلا شعار</span>
                )}
                {editable && <UploadField action={uploadApplicationLogo} label={agency.logoUrl ? "تغيير الشعار" : "رفع الشعار"} />}
              </div>
            </Card>

            <Card title={<>المستندات <Num className="text-caption font-normal text-slate">({docs.length})</Num></>} bodyClassName="p-0">
              {docs.length === 0 ? (
                <EmptyState icon={FileText} title="لم تُرفق مستندات بعد" description="أرفق إجازة الشركة أو السجل التجاري وهوية المخوّل. صورة أو PDF حتى 10 ميغابايت." />
              ) : (
                <ul className="divide-y divide-line">
                  {docs.map((d) => (
                    <li key={d.id} className="flex items-center gap-3 px-5 py-3">
                      <FileText className="size-4 shrink-0 text-slate" />
                      <a href={d.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-body text-ink hover:text-petrol">
                        {DOC_TYPES[d.type as keyof typeof DOC_TYPES] ?? d.type}
                        <span className="ms-2 text-micro text-slate">{d.url.endsWith(".pdf") ? "PDF" : "صورة"} · <Num>{fmtDate(d.uploadedAt)}</Num></span>
                      </a>
                      {editable && (
                        <ConfirmButton action={removeDocument} fields={{ id: d.id }} confirm="حذف هذا المستند؟" variant="ghost">
                          <Trash2 className="size-4" /><span className="sr-only">حذف</span>
                        </ConfirmButton>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {(editable || s === "UNDER_REVIEW") && (
                <UploadField
                  action={uploadDocument}
                  label="إرفاق مستند"
                  accept={DOC_ACCEPT}
                  types={Object.entries(DOC_TYPES).map(([value, label]) => ({ value, label }))}
                  className="border-t border-line px-5 py-4"
                />
              )}
            </Card>
          </div>
        </div>
      </div>
    </main>
  );
}
