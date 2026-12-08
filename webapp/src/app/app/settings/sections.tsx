import { ArrowDown, ArrowUp, Lock, Plus, Tags, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { stageTone, stageToneKeys } from "@/lib/labels";
import { Badge, Card, EmptyState, Field, Input, Num, Textarea, btn, cx } from "@/components/ui";
import type { AgencyUser } from "@/lib/session";
import type { Track } from "@prisma/client";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/client";
import { addCategory, renameCategory, toggleCategory } from "./actions";
import { removeLogo, updateCompany, uploadLogo } from "./company/actions";
import { UploadField } from "../../apply/UploadField";
import { agencyStatusLabel } from "@/lib/labels";
import { fmtDate } from "@/lib/format";
import { planLabel } from "@/lib/onboarding";
import { agencyTone } from "../../admin/agencies/status";
import { addStage, deleteStage, moveStage, saveStage } from "./pipeline/actions";
import { deleteCategory } from "./cash/actions";

const toneName: Record<string, string> = { slate: "رمادي", petrol: "بترولي", deep: "بترولي داكن", gain: "أخضر", flag: "أحمر", ink: "حبري" };

function Swatches({ name = "color", value, idPrefix }: { name?: string; value: string; idPrefix: string }) {
  return (
    <div role="radiogroup" aria-label="لون المرحلة" className="flex items-center gap-1.5">
      {stageToneKeys.map((k) => (
        <label key={k} title={toneName[k]} className="cursor-pointer rounded-full p-0.5 ring-offset-1 ring-offset-surface has-[:checked]:ring-2 has-[:checked]:ring-ink/60">
          <input type="radio" name={name} value={k} defaultChecked={k === value} id={`${idPrefix}-${k}`} className="sr-only" aria-label={toneName[k]} />
          <span className={cx("block size-5 rounded-full", stageTone[k].dot)} />
        </label>
      ))}
    </div>
  );
}

export async function StagesTab({ agencyId, track = "SALE" }: { agencyId: string; track?: Track }) {
  const stages = await prisma.leadStage.findMany({
    where: { agencyId, track },
    orderBy: { sort: "asc" },
    include: { _count: { select: { leads: true } } },
  });
  const isLocked = (s: (typeof stages)[number]) => s.isDefault || s.isWon || s.isLost;

  return (
    <div className="max-w-4xl space-y-6">
      <Card title="المراحل بالترتيب" bodyClassName="p-0">
        <p className="border-b border-line px-5 py-3 text-caption text-slate">
          مرحلة البداية ومرحلتا الإغلاق ({track === "SALE" ? "تم البيع" : "تم التأجير"}، خسارة) ثابتة لأن التقارير والعمولات تعتمد عليها. يمكنك إعادة تسميتها وتغيير لونها فقط.
        </p>
        <ul className="divide-y divide-line">
          {stages.map((s, i) => {
            const locked = isLocked(s);
            const prev = stages[i - 1], next = stages[i + 1];
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <Num className="w-5 text-center text-caption text-slate">{i + 1}</Num>
                <ActionForm action={saveStage} className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <input type="hidden" name="id" value={s.id} />
                    <span className={cx("size-2.5 shrink-0 rounded-full", stageTone[s.color]?.dot ?? "bg-slate")} />
                    <div className="w-52"><Input name="name" defaultValue={s.name} required maxLength={40} aria-label="اسم المرحلة" className="py-1.5" /></div>
                    <Swatches value={s.color} idPrefix={s.id} />
                    <SubmitButton variant="secondary" size="sm">حفظ</SubmitButton>
                  </div>
                </ActionForm>
                <div className="flex items-center gap-2">
                  {s.isDefault && <Badge tone="petrol"><Lock className="size-3" /> مرحلة البداية</Badge>}
                  {s.isWon && <Badge tone="gain"><Lock className="size-3" /> مرحلة الفوز</Badge>}
                  {s.isLost && <Badge tone="flag"><Lock className="size-3" /> مرحلة الخسارة</Badge>}
                  <span className="text-caption text-slate"><Num>{s._count.leads}</Num> طلب</span>
                </div>
                {!locked && (
                  <div className="flex items-center gap-1">
                    <form action={moveStage}>
                      <input type="hidden" name="id" value={s.id} /><input type="hidden" name="dir" value="up" />
                      <button disabled={!prev || isLocked(prev)} className={btn("ghost", "sm")} aria-label={`رفع ${s.name}`}><ArrowUp className="size-4" /></button>
                    </form>
                    <form action={moveStage}>
                      <input type="hidden" name="id" value={s.id} /><input type="hidden" name="dir" value="down" />
                      <button disabled={!next || isLocked(next)} className={btn("ghost", "sm")} aria-label={`خفض ${s.name}`}><ArrowDown className="size-4" /></button>
                    </form>
                    {s._count.leads === 0 ? (
                      <ConfirmButton action={deleteStage} fields={{ id: s.id }} confirm={`حذف مرحلة «${s.name}»؟`} variant="ghost">
                        <Trash2 className="size-4" /> <span className="sr-only">حذف</span>
                      </ConfirmButton>
                    ) : (
                      <span title="لا يمكن حذف مرحلة فيها طلبات. انقل طلباتها أولاً." className={cx(btn("ghost", "sm"), "cursor-not-allowed opacity-40")}>
                        <Trash2 className="size-4" />
                      </span>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Card>

      <Card title="إضافة مرحلة">
        <ActionForm action={addStage} resetOnSuccess>
          <input type="hidden" name="track" value={track} />
          <div className="flex flex-wrap items-end gap-3">
            <Field label="اسم المرحلة" className="w-60">
              <Input name="name" required maxLength={40} placeholder="مثال: حجز بعربون" />
            </Field>
            <div>
              <span className="mb-1.5 block text-caption font-medium text-ink">اللون</span>
              <div className="flex h-[42px] items-center"><Swatches value="petrol" idPrefix="new" /></div>
            </div>
            <SubmitButton><Plus className="size-4" /> إضافة المرحلة</SubmitButton>
          </div>
          <p className="mt-2 text-micro text-slate">تُضاف المرحلة الجديدة قبل مرحلتي الإغلاق، ويمكنك تحريكها بعد ذلك.</p>
        </ActionForm>
      </Card>
    </div>
  );
}

export async function CashTab({ agencyId }: { agencyId: string }) {
  const cats = await prisma.cashCategory.findMany({
    where: { agencyId },
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    include: { _count: { select: { entries: true } } },
  });
  const groups = [
    { dir: "IN" as const, title: "تصنيفات القبض", hint: "مثال: عمولة إيجار، خدمة تثمين" },
    { dir: "OUT" as const, title: "تصنيفات الصرف", hint: "مثال: رواتب، إعلانات ممولة" },
  ];

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      {groups.map((g) => {
        const list = cats.filter((c) => c.direction === g.dir);
        return (
          <Card key={g.dir} title={<span className="flex items-center gap-2">{g.title} <Num className="rounded-full bg-ink/5 px-1.5 text-micro font-normal text-slate">{list.length}</Num></span>} bodyClassName="p-0">
            {list.length === 0 ? (
              <EmptyState icon={Tags} title="لا تصنيفات بعد" description="أضف أول تصنيف من الحقل في الأسفل ليستخدمه المحاسب في الصندوق." />
            ) : (
              <ul className="divide-y divide-line">
                {list.map((c) => (
                  <li key={c.id} className={cx("flex items-center gap-2 px-5 py-2.5", !c.isActive && "bg-paper/50")}>
                    <ActionForm action={renameCategory} className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <input type="hidden" name="id" value={c.id} />
                        <Input name="name" defaultValue={c.name} required maxLength={60} aria-label="اسم التصنيف" className={cx("py-1.5", !c.isActive && "text-slate")} />
                        <SubmitButton variant="ghost" size="sm">حفظ</SubmitButton>
                      </div>
                    </ActionForm>
                    <span className="w-16 shrink-0 text-center text-micro text-slate"><Num>{c._count.entries}</Num> حركة</span>
                    {c.isActive ? (
                      <ConfirmButton action={toggleCategory} fields={{ id: c.id }} confirm={`إيقاف تصنيف «${c.name}»؟ لن يظهر في الحركات الجديدة، وتبقى الحركات السابقة كما هي.`} variant="ghost">إيقاف</ConfirmButton>
                    ) : (
                      <ConfirmButton action={toggleCategory} fields={{ id: c.id }} confirm={`إعادة تفعيل «${c.name}»؟`} variant="secondary">تفعيل</ConfirmButton>
                    )}
                    {c._count.entries === 0 ? (
                      <ConfirmButton action={deleteCategory} fields={{ id: c.id }} confirm={`حذف تصنيف «${c.name}» نهائياً؟`} variant="ghost">
                        <Trash2 className="size-4" aria-label={`حذف ${c.name}`} />
                      </ConfirmButton>
                    ) : (
                      <span title="لا يمكن حذف تصنيف عليه حركات. أوقفه بدلاً من ذلك." className={cx(btn("ghost", "sm"), "cursor-not-allowed opacity-40")}>
                        <Trash2 className="size-4" aria-label="الحذف غير متاح" />
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <ActionForm action={addCategory} resetOnSuccess className="border-t border-line px-5 py-4">
              <input type="hidden" name="direction" value={g.dir} />
              <div className="flex gap-2">
                <Input name="name" required maxLength={60} placeholder={g.hint} aria-label={`تصنيف جديد: ${g.title}`} />
                <SubmitButton variant="secondary"><Plus className="size-4" /> إضافة</SubmitButton>
              </div>
            </ActionForm>
          </Card>
        );
      })}
    </div>
  );
}

const daysUntil = (d: Date) => Math.ceil((d.getTime() - Date.now()) / 86_400_000);

export function CompanySection({ agency, canEdit }: { agency: AgencyUser["agency"]; canEdit: boolean }) {
  const trialLeft = agency.trialEndsAt ? daysUntil(agency.trialEndsAt) : null;
  return (
    <div className="grid max-w-5xl items-start gap-6 lg:grid-cols-[1fr_320px]">
      <ActionForm action={updateCompany} className="space-y-6">
        {/* Owner-only: managers see the same form disabled. */}
        <fieldset disabled={!canEdit} className="space-y-6">
          {!canEdit && <p className="rounded-s bg-paper px-3.5 py-2.5 text-caption text-slate">بيانات الشركة يعدّلها مالك الشركة فقط.</p>}
          <Card title="الملف العام">
            <div className="space-y-4">
              <Field label="اسم الشركة">
                <Input name="nameAr" required maxLength={120} defaultValue={agency.nameAr} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="هاتف الشركة" hint="يظهر للباحثين على صفحة شركتك في شناشيل.">
                  <Input name="phone" inputMode="tel" dir="ltr" className="num text-end" defaultValue={agency.phone?.replace(/^\+964/, "0") ?? ""} placeholder="0770 123 4567" />
                </Field>
                <Field label="رقم إجازة المكتب">
                  <Input name="licenseNumber" maxLength={60} dir="ltr" className="num text-end" defaultValue={agency.licenseNumber ?? ""} />
                </Field>
              </div>
              <Field label="العنوان">
                <Input name="addressAr" maxLength={300} defaultValue={agency.addressAr ?? ""} placeholder="مثال: بغداد، المنصور، شارع 14 رمضان" />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="أوقات الدوام">
                  <Input name="hoursAr" maxLength={120} defaultValue={agency.hoursAr ?? ""} placeholder="مثال: السبت إلى الخميس، 9 صباحاً إلى 6 مساءً" />
                </Field>
                <Field label="الموقع الإلكتروني">
                  <Input name="websiteUrl" maxLength={200} dir="ltr" defaultValue={agency.websiteUrl ?? ""} placeholder="example.iq" />
                </Field>
              </div>
              <Field label="مناطق الخدمة" hint="مفصولة بفواصل.">
                <Input name="serviceAreasAr" maxLength={500} defaultValue={agency.serviceAreasAr ?? ""} placeholder="مثال: المنصور، اليرموك، حي الجامعة" />
              </Field>
              <Field label="نبذة عن الشركة">
                <Textarea name="descriptionAr" rows={4} maxLength={2000} defaultValue={agency.descriptionAr ?? ""} />
              </Field>
            </div>
          </Card>
          <Card title="طريقة العمل">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="هدف وقت الرد على الطلب (بالدقائق)" hint="الطلب الجديد يُعدّ متأخراً إذا لم يُرد عليه خلال هذه المدة.">
                <Input name="defaultSlaMin" type="number" min={1} max={1440} required defaultValue={agency.defaultSlaMin} className="num" />
              </Field>
              <Field label="بادئة رقم البيع" hint={`مثال الرقم القادم: ${agency.saleRefPrefix}-${agency.saleSeq + 1}`}>
                <Input name="saleRefPrefix" required maxLength={6} dir="ltr" defaultValue={agency.saleRefPrefix} className="num uppercase" />
              </Field>
            </div>
            {canEdit && <SubmitButton className="mt-5" pendingLabel="جارٍ الحفظ...">حفظ بيانات الشركة</SubmitButton>}
          </Card>
        </fieldset>
      </ActionForm>

      <div className="space-y-6">
        <Card title="الشعار">
          <div className="flex items-center gap-4">
            {agency.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={agency.logoUrl} alt="شعار الشركة" className="size-16 rounded-m border border-line object-contain" />
            ) : (
              <span className="grid size-16 place-items-center rounded-m border border-dashed border-line text-micro text-slate">بلا شعار</span>
            )}
            {canEdit && (
              <div className="flex flex-wrap gap-2">
                <UploadField action={uploadLogo} label={agency.logoUrl ? "تغيير" : "رفع الشعار"} />
                {agency.logoUrl && <ConfirmButton action={removeLogo} confirm="حذف شعار الشركة؟" variant="ghost">حذف</ConfirmButton>}
              </div>
            )}
          </div>
        </Card>

        <Card title="الحالة والاشتراك">
          <dl className="grid grid-cols-[96px_1fr] gap-x-3 gap-y-3 text-body">
            <dt className="text-caption text-slate">حالة الشركة</dt>
            <dd><Badge tone={agencyTone[agency.status]}>{agencyStatusLabel[agency.status]}</Badge></dd>
            <dt className="text-caption text-slate">الخطة</dt>
            <dd>{planLabel[agency.plan] ?? agency.plan}</dd>
            {agency.plan === "trial" && (
              <>
                <dt className="text-caption text-slate">نهاية التجربة</dt>
                <dd>
                  {agency.trialEndsAt ? <><Num>{fmtDate(agency.trialEndsAt)}</Num> {trialLeft != null && <span className={cx("text-caption", trialLeft <= 3 ? "text-flag" : "text-slate")}>({trialLeft > 0 ? <>متبقٍ <Num>{trialLeft}</Num> يوماً</> : "انتهت"})</span>}</> : "غير محددة"}
                </dd>
              </>
            )}
          </dl>
          {agency.status !== "ACCEPTED" && (
            <p className="mt-4 rounded-s bg-flag/[0.06] px-3 py-2.5 text-caption text-flag">
              إعلانات الشركة لا تظهر في سوق شناشيل حتى تُقبل الشركة.{" "}
              <a href="/apply" className="font-medium underline">متابعة الطلب</a>
            </p>
          )}
          <p className="mt-4 border-t border-line pt-3 text-caption text-slate">
            الفوترة يدوية حالياً: لتغيير الخطة أو تمديد التجربة تواصل مع إدارة شناشيل.
          </p>
        </Card>
      </div>
    </div>
  );
}
