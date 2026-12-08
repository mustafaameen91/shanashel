import { ExternalLink, FileText, Image as ImageIcon, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { fmtDateTime } from "@/lib/format";
import { Badge, Card, EmptyState, Field, Input, Num, PageHeader, Tabs, Textarea } from "@/components/ui";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/client";
import { BannerDialog } from "./BannerDialog";
import { deleteBanner, saveLegal, toggleBanner } from "./actions";
import { LEGAL_SLUGS, legalLabel } from "./legal";

export default async function CmsPage({ searchParams }: PageProps<"/admin/cms">) {
  await requireAdmin();
  const tab = (await searchParams).tab === "legal" ? "legal" : "banners";

  return (
    <>
      <PageHeader
        title="المحتوى"
        description="بانرات الصفحة الرئيسية في تطبيق الباحثين والصفحات القانونية."
        actions={tab === "banners" ? <BannerDialogSlot /> : undefined}
      />
      <Tabs
        active={tab}
        items={[
          { key: "banners", label: "بانرات الرئيسية", href: "/admin/cms?tab=banners" },
          { key: "legal", label: "الصفحات القانونية", href: "/admin/cms?tab=legal" },
        ]}
      />
      {tab === "banners" ? <Banners /> : <Legal />}
    </>
  );
}

async function BannerDialogSlot() {
  const n = await prisma.homeBanner.count();
  return <BannerDialog nextOrder={n} />;
}

async function Banners() {
  const banners = await prisma.homeBanner.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  const linked = await prisma.listing.findMany({
    where: { id: { in: banners.filter((b) => b.linkType === "listing" && b.linkValue).map((b) => b.linkValue!) } },
    select: { id: true, referenceCode: true, titleAr: true },
  });

  if (banners.length === 0) {
    return (
      <Card>
        <EmptyState icon={ImageIcon} title="لا بانرات بعد" description="أضف بانراً ليظهر في أعلى الصفحة الرئيسية لتطبيق الباحثين." action={<BannerDialog nextOrder={0} />} />
      </Card>
    );
  }
  return (
    <ul className="space-y-3">
      {banners.map((b) => {
        const l = linked.find((x) => x.id === b.linkValue);
        return (
          <li key={b.id} className="flex flex-wrap items-center gap-5 rounded-m border border-line bg-surface p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={b.imageUrl} alt="" className="aspect-[16/7] w-56 shrink-0 rounded-s object-cover" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-bodyL font-semibold text-ink">{b.titleAr}</h2>
                {b.isActive ? <Badge tone="gain">ظاهر</Badge> : <Badge>مخفي</Badge>}
                <span className="text-caption text-slate">الترتيب <Num>{b.sortOrder}</Num></span>
              </div>
              {b.subtitleAr && <p className="mt-0.5 text-body text-slate">{b.subtitleAr}</p>}
              <p className="mt-2 flex items-center gap-1 text-caption text-slate">
                {b.linkType === "none" && "بلا رابط"}
                {b.linkType === "listing" && (l ? <>يفتح الإعلان <Num className="text-ink">{l.referenceCode}</Num>: {l.titleAr}</> : <span className="text-flag">الإعلان المرتبط لم يعد موجوداً</span>)}
                {b.linkType === "url" && b.linkValue && (
                  <a href={b.linkValue} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-petrol hover:underline">
                    <ExternalLink className="size-3.5" /> <bdi>{b.linkValue}</bdi>
                  </a>
                )}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <BannerDialog banner={{ ...b, linkLabel: l?.referenceCode }} />
              <form action={toggleBanner}>
                <input type="hidden" name="id" value={b.id} />
                <SubmitButton variant="secondary" size="sm">{b.isActive ? "إخفاء" : "إظهار"}</SubmitButton>
              </form>
              <ConfirmButton action={deleteBanner} fields={{ id: b.id }} confirm={`حذف بانر «${b.titleAr}» نهائياً؟`} variant="ghost">
                <Trash2 className="size-4" /> <span className="sr-only">حذف</span>
              </ConfirmButton>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

async function Legal() {
  const docs = await prisma.legalDoc.findMany();
  return (
    <div className="space-y-6">
      {LEGAL_SLUGS.map((slug) => {
        const d = docs.find((x) => x.slug === slug);
        return (
          <Card
            key={slug}
            title={<span className="flex items-center gap-2"><FileText className="size-4 text-slate" /> {legalLabel[slug]}</span>}
            actions={
              d ? (
                <span className="text-caption text-slate">
                  الإصدار <Num className="font-medium text-ink">{d.version}</Num> · آخر تحديث <bdi>{fmtDateTime(d.updatedAt)}</bdi>
                </span>
              ) : (
                <Badge tone="warn">لم تُنشر بعد</Badge>
              )
            }
          >
            <ActionForm action={saveLegal} className="space-y-4">
              <input type="hidden" name="slug" value={slug} />
              <Field label="العنوان">
                <Input name="titleAr" required minLength={2} maxLength={120} defaultValue={d?.titleAr ?? legalLabel[slug]} />
              </Field>
              <Field label="النص" hint="كل حفظ يُنشئ إصداراً جديداً.">
                <Textarea name="bodyAr" required minLength={20} rows={10} defaultValue={d?.bodyAr ?? ""} className="leading-7" />
              </Field>
              <div className="flex justify-end">
                <SubmitButton pendingLabel="جارٍ الحفظ...">{d ? "حفظ إصدار جديد" : "نشر الصفحة"}</SubmitButton>
              </div>
            </ActionForm>
          </Card>
        );
      })}
    </div>
  );
}
