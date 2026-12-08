import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertCircle, ArrowUpLeft, Banknote, Building2, CheckCircle2, FileClock, FileText, Lock, LockOpen, Pencil, PieChart, Printer, Trash2, UserRound, Users,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, FINANCE } from "@/lib/session";
import { fmtIqd, fmtNum, fmtUsd, num, round2 } from "@/lib/money";
import { fmtDate, fmtDateTime, fmtPhone } from "@/lib/format";
import { employmentLabel, moneyStatusLabel, payMethodLabel, splitRoleLabel } from "@/lib/labels";
import { Avatar, Badge, Card, EmptyState, LinkButton, Num, PageHeader, Stat, btn, cx, type Tone } from "@/components/ui";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/client";
import { Waterfall, splitColors } from "../Waterfall";
import { MoneyDialog } from "../MoneyDialog";
import { ATTACHMENT_SLOTS } from "../slots";
import { AttachmentSlot, ReceiptImage } from "../SaleFiles";
import {
  confirmSaleAction, deleteAttachment, deleteDraftAction, deleteReceipt, deleteSplitPayment, deleteSplitReceipt,
  recordReceipt, recordSaleExtra, recordSplitPayment, resetSaleExtra, setSaleLock, uploadAttachment, uploadSplitReceipt,
} from "../actions";

const devTone: Record<string, Tone> = { PENDING: "warn", PARTIAL: "petrol", RECEIVED: "gain" };

export default async function SalePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ upload?: string }> }) {
  const user = await requireAgency(FINANCE);
  const { id } = await params;
  const { upload: uploadError } = await searchParams;
  const sale = await prisma.sale.findFirst({
    where: { id, agencyId: user.agencyId },
    include: {
      customer: { select: { id: true, name: true, phone: true } },
      project: { include: { developer: { select: { name: true } } } },
      unit: true,
      lead: { select: { id: true, agent: { select: { name: true } } } },
      splits: {
        orderBy: { position: "asc" },
        include: { user: { select: { id: true, name: true, employmentType: true } }, payments: { orderBy: [{ seq: "asc" }, { paidOn: "asc" }] } },
      },
      receipts: { orderBy: [{ seq: "asc" }, { receivedOn: "asc" }] },
      attachments: { orderBy: { slot: "asc" } },
    },
  });
  if (!sale) notFound();

  // Who recorded what: payments, receipts, creation and lock carry user ids without relations.
  const actorIds = [sale.createdById, sale.lockedById, ...sale.receipts.map((r) => r.receivedById), ...sale.splits.flatMap((s) => s.payments.map((p) => p.paidById))];
  const actors = new Map(
    (await prisma.user.findMany({ where: { id: { in: actorIds.filter((x): x is string => !!x) }, agencyId: user.agencyId }, select: { id: true, name: true } })).map((u) => [u.id, u.name]),
  );
  const who = (uid: string | null) => (uid ? actors.get(uid) : undefined);

  const draft = sale.status === "DRAFT";
  const locked = !!sale.lockedAt;
  const owner = user.role === "AGENCY_OWNER";
  const fx = num(sale.fxRateIqdPerUsd);
  const usd = (v: number) => (fx > 0 ? fmtUsd(v / fx) : "");
  const splits = sale.splits.map((s) => {
    const paid = round2(s.payments.reduce((a, p) => a + num(p.amountIqd), 0));
    return { ...s, name: s.user?.name ?? s.recipientName ?? "بلا اسم", amount: num(s.amountIqd), paid, remaining: round2(num(s.amountIqd) - paid) };
  });
  const colors = splitColors(splits);
  const expected = round2(num(sale.commissionIqd) - num(sale.adminFeeIqd));
  const received = round2(sale.receipts.reduce((a, r) => a + num(r.amountIqd), 0));
  const devRemaining = Math.max(0, round2(expected - received));
  const paidTotal = round2(splits.reduce((a, s) => a + s.paid, 0));
  const owedTotal = round2(splits.reduce((a, s) => a + s.amount, 0));
  const companyShare = num(sale.companyShareIqd);
  const canConfirmNow = draft && !!sale.projectId && num(sale.totalPriceIqd) > 0;
  const unitBits = sale.unit ? [sale.unit.propertyTypeAr, sale.unit.areaSize ? `${sale.unit.areaSize} م²` : null, `الطابق ${sale.unit.floor}`].filter(Boolean).join(" · ") : null;

  return (
    <>
      <PageHeader
        back={{ href: draft ? "/app/sales?tab=drafts" : "/app/sales", label: "المبيعات والعمولات" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {draft ? "مسودة بيع" : <>البيع <Num>{sale.refNo}</Num></>}
            {draft ? <Badge tone="warn"><FileClock className="size-3.5" /> بانتظار التأكيد</Badge> : <Badge tone="gain"><CheckCircle2 className="size-3.5" /> مؤكد</Badge>}
            {locked && <Badge tone="ink"><Lock className="size-3.5" /> مقفل</Badge>}
          </span>
        }
        description={
          <>
            {sale.customer.name} · {sale.project?.nameAr ?? "بلا مشروع"}
            {sale.unit && <> · الوحدة <Num>{sale.unit.code}</Num></>} · <bdi>{fmtDate(sale.saleDate)}</bdi>
          </>
        }
        actions={
          draft ? (
            <>
              <ConfirmButton action={deleteDraftAction} fields={{ id: sale.id }} variant="ghost" size="md" confirm="حذف هذه المسودة نهائياً مع مرفقاتها؟">
                <Trash2 className="size-4" /> حذف المسودة
              </ConfirmButton>
              <LinkButton href={`/app/sales/${sale.id}/edit`}><Pencil className="size-4" /> مراجعة وتأكيد</LinkButton>
            </>
          ) : (
            <>
              <a href={`/app/sales/${sale.id}/receipt.pdf`} target="_blank" rel="noreferrer" className={btn("secondary")}><FileText className="size-4" /> إيصال البيع</a>
              <a href={`/app/sales/${sale.id}/invoice.pdf`} target="_blank" rel="noreferrer" className={btn("secondary")}><Printer className="size-4" /> فاتورة العمولة</a>
              {owner && (
                <ConfirmButton
                  action={setSaleLock}
                  fields={{ id: sale.id, lock: locked ? "0" : "1" }}
                  variant="secondary"
                  size="md"
                  confirm={locked ? "فتح قفل البيع يسمح بتعديل أرقامه وحصصه ومرفقاته. متابعة؟" : "قفل البيع يمنع تعديل أرقامه وحصصه ومرفقاته والتعزيز والعمولة الخارجية. دفعات الحصص واستلامات المطوّر تبقى مسموحة. متابعة؟"}
                >
                  {locked ? <><LockOpen className="size-4" /> فتح القفل</> : <><Lock className="size-4" /> قفل البيع</>}
                </ConfirmButton>
              )}
              {locked ? (
                <button type="button" disabled className={btn("primary")}><Pencil className="size-4" /> تعديل</button>
              ) : (
                <LinkButton href={`/app/sales/${sale.id}/edit`}><Pencil className="size-4" /> تعديل</LinkButton>
              )}
            </>
          )
        }
      />

      {uploadError && (
        <p role="alert" className="mb-4 flex items-start gap-2 rounded-m border border-flag/20 bg-flag/[0.04] px-5 py-3 text-caption text-flag">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /> حُفظ البيع، لكن تعذّر رفع بعض المرفقات: {uploadError}. ارفعها من قسم المرفقات أدناه.
        </p>
      )}

      {draft && (
        <div className="mb-6 flex flex-wrap items-start gap-3 rounded-m border border-flag/20 bg-flag/[0.04] px-5 py-4">
          <FileClock className="mt-0.5 size-5 shrink-0 text-flag/80" />
          <div className="min-w-0 flex-1 text-body">
            <p className="font-medium text-ink">{sale.leadId ? "هذه مسودة أنشأها خط المبيعات تلقائياً عند كسب الطلب." : "هذه مسودة بيع."}</p>
            <p className="mt-0.5 text-caption text-slate">
              لا تدخل في أي رقم مالي حتى تؤكدها.{canConfirmNow ? " إن كانت الأرقام والحصص صحيحة أكّدها الآن، أو راجعها أولاً." : " أكمل المشروع وسعر البيع من صفحة المراجعة ثم أكّدها."}
            </p>
          </div>
          {canConfirmNow && (
            <ActionForm action={confirmSaleAction}>
              <input type="hidden" name="id" value={sale.id} />
              <SubmitButton size="sm" pendingLabel="جارٍ التأكيد"><CheckCircle2 className="size-4" /> تأكيد الآن</SubmitButton>
            </ActionForm>
          )}
        </div>
      )}

      {locked && (
        <p role="status" className="mb-6 flex items-center gap-2 rounded-m border border-line bg-paper px-5 py-3 text-caption text-slate">
          <Lock className="size-4 shrink-0" />
          <span>
            مقفل منذ <bdi className="num text-ink">{fmtDateTime(sale.lockedAt)}</bdi>
            {who(sale.lockedById) && <> بواسطة <span className="text-ink">{who(sale.lockedById)}</span></>}.
            الدفعات والاستلامات مسموحة، أما الأرقام والحصص والمرفقات فلا تتغير حتى {owner ? "تفتح القفل" : "يفتحه مالك الشركة"}.
          </span>
        </p>
      )}

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="سعر البيع" value={<Num>{fmtNum(sale.totalPriceIqd)}</Num>} hint={<Num>{usd(num(sale.totalPriceIqd))}</Num>} icon={Building2} />
        <Stat label="صافي العمولة" value={<Num>{fmtNum(sale.netCommissionIqd)}</Num>} hint={<Num>{usd(num(sale.netCommissionIqd))}</Num>} icon={Banknote} />
        <Stat label="الموزّع على الحصص" value={<Num>{fmtNum(owedTotal)}</Num>} hint={<>المدفوع <Num>{fmtNum(paidTotal)}</Num></>} icon={Users} />
        <Stat
          label="المتبقي للشركة"
          value={<Num className={companyShare < 0 ? "text-flag" : undefined}>{fmtNum(companyShare)}</Num>}
          hint={companyShare < 0 ? "الحصص أكبر من الصافي" : <Num>{usd(companyShare)}</Num>}
          icon={PieChart}
        />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <Card
            title="حصص العمولة"
            actions={owedTotal > 0 && !draft ? <span className="text-caption text-slate">مدفوع <Num className="font-medium text-ink">{fmtNum(paidTotal)}</Num> من <Num>{fmtNum(owedTotal)}</Num></span> : undefined}
            bodyClassName="p-0"
          >
            {splits.length === 0 ? (
              <EmptyState
                icon={UserRound}
                title="لا حصص لهذا البيع"
                description="كامل صافي العمولة يذهب للشركة. أضف حصص الوكلاء والمدير من صفحة التعديل."
                action={!locked ? <LinkButton href={`/app/sales/${sale.id}/edit`} variant="secondary">إضافة حصص</LinkButton> : undefined}
              />
            ) : (
              <ul className="divide-y divide-line">
                {splits.map((s, i) => {
                  const done = !!s.paidAt;
                  const status = done ? { tone: "gain" as Tone, label: "مدفوعة" } : s.paid > 0 ? { tone: "petrol" as Tone, label: "مدفوعة جزئياً" } : { tone: "warn" as Tone, label: "مستحقة" };
                  return (
                    <li key={s.id} className="px-5 py-4">
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex min-w-[14rem] flex-1 items-center gap-3">
                          <span className="relative">
                            <Avatar name={s.name} />
                            <span className={cx("absolute -bottom-0.5 -end-0.5 size-3 rounded-full ring-2 ring-surface", colors[i])} aria-hidden />
                          </span>
                          <div className="min-w-0">
                            <p className="flex items-center gap-2 font-medium text-ink">
                              {s.user ? (
                                <Link href={`/app/people/${s.user.id}`} className="truncate hover:text-petrol hover:underline">{s.name}</Link>
                              ) : (
                                <span className="truncate">{s.name}</span>
                              )}
                              {!draft && <Badge tone={status.tone}>{status.label}</Badge>}
                            </p>
                            <p className="text-caption text-slate">
                              {splitRoleLabel[s.role]}
                              {s.user && <> · {employmentLabel[s.user.employmentType]}</>} · <Num>{Number(num(s.percentage).toFixed(2))}%</Num>{" "}
                              {s.baseMode === "TOTAL" ? "من كامل الصافي" : "من المتبقي"} (<Num>{fmtNum(s.baseIqd)}</Num>)
                            </p>
                          </div>
                        </div>
                        <dl className="grid grid-cols-[repeat(3,6.5rem)] gap-2 text-end">
                          <div>
                            <dt className="text-micro text-slate">الحصة</dt>
                            <dd>
                              <Num className="block font-display font-semibold text-ink">{fmtNum(s.amount)}</Num>
                              <Num className="block text-micro text-slate">{usd(s.amount)}</Num>
                            </dd>
                          </div>
                          <div>
                            <dt className="text-micro text-slate">المدفوع</dt>
                            <dd><Num className="font-medium text-ink">{fmtNum(s.paid)}</Num></dd>
                          </div>
                          <div>
                            <dt className="text-micro text-slate">المتبقي</dt>
                            <dd><Num className={cx("font-medium", s.remaining > 0 ? "text-flag" : "text-slate")}>{fmtNum(Math.max(0, s.remaining))}</Num></dd>
                          </div>
                        </dl>
                        <div className="flex w-[9rem] items-center justify-end gap-2">
                          {!draft && (
                            <ReceiptImage
                              splitId={s.id}
                              name={s.name}
                              url={s.receiptFile}
                              canEdit={!locked}
                              upload={uploadSplitReceipt}
                              remove={deleteSplitReceipt}
                            />
                          )}
                          {!draft && s.remaining > 0.01 && (
                            <MoneyDialog
                              action={recordSplitPayment}
                              title={`تسجيل دفعة · ${s.name}`}
                              trigger="دفعة"
                              hidden={{ splitId: s.id }}
                              max={s.remaining}
                              suggested={s.remaining}
                              defaultMethod="CASH"
                              submitLabel="تسجيل الدفعة"
                            />
                          )}
                        </div>
                      </div>
                      {s.payments.length > 0 && (
                        <ul className="mt-3 space-y-1.5 border-s-2 border-line ps-4 ms-4">
                          {s.payments.map((p) => (
                            <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-slate">
                              <span className="num rounded-s bg-paper px-1.5 text-micro text-ink">#{p.seq}</span>
                              <Num className="font-medium text-ink">{fmtIqd(p.amountIqd)}</Num>
                              <span>{payMethodLabel[p.method]}</span>
                              <bdi className="num">{fmtDate(p.paidOn)}</bdi>
                              {who(p.paidById) && <span>سجّلها {who(p.paidById)}</span>}
                              {p.notes && <span>· {p.notes}</span>}
                              <span className="ms-auto flex items-center gap-1">
                                <a href={`/app/sales/${sale.id}/voucher/${p.id}`} target="_blank" rel="noreferrer" className={btn("ghost", "sm")} title="سند صرف عمولة">
                                  <Printer className="size-3.5" /> سند صرف
                                </a>
                                <ConfirmButton action={deleteSplitPayment} fields={{ id: p.id }} variant="ghost" confirm={`حذف الدفعة رقم ${p.seq} بمبلغ ${fmtNum(p.amountIqd)} د.ع؟ سيُعاد ترقيم الدفعات ويتغير رصيد الصندوق.`}>
                                  <Trash2 className="size-3.5" />
                                  <span className="sr-only">حذف الدفعة</span>
                                </ConfirmButton>
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card
            title="عمولة المطوّر"
            actions={!draft && <Badge tone={devTone[sale.devCommissionStatus]}>{moneyStatusLabel[sale.devCommissionStatus]}</Badge>}
            bodyClassName="p-0"
          >
            <div className="grid gap-px border-b border-line bg-line sm:grid-cols-3">
              {[
                { label: "المتوقع من المطوّر", value: expected, hint: "العمولة بعد الرسوم الإدارية" },
                { label: "المستلم حتى الآن", value: received, hint: `${sale.receipts.length} دفعة` },
                { label: "المتبقي", value: devRemaining, hint: devRemaining > 0 ? "بانتظار التحصيل" : "اكتمل التحصيل" },
              ].map((x, i) => (
                <div key={x.label} className="bg-surface px-5 py-4">
                  <p className="text-caption text-slate">{x.label}</p>
                  <Num className={cx("mt-1 block font-display text-title font-semibold", i === 2 && x.value > 0 ? "text-flag" : i === 1 && x.value > 0 ? "text-gain" : "text-ink")}>{fmtNum(x.value)}</Num>
                  <p className="text-micro text-slate">{x.hint}</p>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between gap-3 px-5 py-3">
              <p className="text-caption text-slate">
                {sale.project ? <>المطوّر: <span className="text-ink">{sale.project.developer.name}</span></> : "لم يُحدَّد المشروع"}
                {fx > 0 && <> · يعادل <Num>{fmtUsd(expected / fx)}</Num></>}
              </p>
              {!draft && devRemaining > 0.01 && (
                <MoneyDialog
                  action={recordReceipt}
                  title="تسجيل استلام من المطوّر"
                  trigger="تسجيل استلام"
                  hidden={{ saleId: sale.id }}
                  max={devRemaining}
                  suggested={devRemaining}
                  defaultMethod="BANK"
                  submitLabel="تسجيل الاستلام"
                />
              )}
            </div>
            {sale.receipts.length > 0 ? (
              <ul className="divide-y divide-line border-t border-line">
                {sale.receipts.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-caption">
                    <span className="num rounded-s bg-paper px-1.5 text-micro text-ink">#{r.seq}</span>
                    <Num className="font-medium text-gain">+{fmtIqd(r.amountIqd)}</Num>
                    <span className="text-slate">{payMethodLabel[r.method]}</span>
                    <Num className="text-slate">{fmtDate(r.receivedOn)}</Num>
                    {who(r.receivedById) && <span className="text-slate">سجّله {who(r.receivedById)}</span>}
                    {r.notes && <span className="text-slate">· {r.notes}</span>}
                    <span className="ms-auto">
                      <ConfirmButton action={deleteReceipt} fields={{ id: r.id }} variant="ghost" confirm={`حذف الاستلام رقم ${r.seq} بمبلغ ${fmtNum(r.amountIqd)} د.ع؟ سيُعاد ترقيم الاستلامات ويتغير رصيد الصندوق.`}>
                        <Trash2 className="size-3.5" />
                        <span className="sr-only">حذف الاستلام</span>
                      </ConfirmButton>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="border-t border-line px-5 py-4 text-caption text-slate">
                {draft ? "تسجيل الاستلام متاح بعد تأكيد البيع." : "لم يُسجَّل أي استلام من المطوّر بعد."}
              </p>
            )}
          </Card>

          {num(sale.topupIqd) > 0 && (
            <ExtraSection
              kind="topup"
              saleId={sale.id}
              draft={draft}
              locked={locked}
              fx={fx}
              due={num(sale.topupIqd)}
              done={num(sale.topupReceivedIqd)}
              on={sale.topupReceivedOn}
              method={sale.topupMethod}
              status={sale.topupStatus}
              note={
                sale.topupAffectsPool
                  ? <><Num>{Number(num(sale.topupPct).toFixed(2))}%</Num> من سعر البيع، يُضاف إلى صافي العمولة. عند استلامه يدخل الصندوق.</>
                  : <><Num>{Number(num(sale.topupPct).toFixed(2))}%</Num> من سعر البيع، خارج الصافي ويذهب مباشرة إلى <span className="text-ink">{sale.topupName}</span>، لذلك لا يدخل الصندوق.</>
              }
            />
          )}
          {num(sale.kickbackIqd) > 0 && (
            <ExtraSection
              kind="kickback"
              saleId={sale.id}
              draft={draft}
              locked={locked}
              fx={fx}
              due={num(sale.kickbackIqd)}
              done={num(sale.kickbackPaidIqd)}
              on={sale.kickbackPaidOn}
              method={sale.kickbackMethod}
              status={sale.kickbackStatus}
              note={<><Num>{Number(num(sale.kickbackPct).toFixed(2))}%</Num> من العمولة إلى <span className="text-ink">{sale.kickbackName}</span>. عند دفعها تُخصم من الصندوق.</>}
            />
          )}

          <Card title="المرفقات" actions={<span className="text-micro text-slate">صور أو PDF، حتى ١٠ ميغابايت للملف</span>}>
            <ul className="grid gap-3 sm:grid-cols-2">
              {ATTACHMENT_SLOTS.map((label, i) => {
                const a = sale.attachments.find((x) => x.slot === i + 1);
                return (
                  <AttachmentSlot
                    key={label}
                    saleId={sale.id}
                    slot={i + 1}
                    label={label}
                    file={a ? { id: a.id, url: a.url, originalName: a.originalName, mimeType: a.mimeType } : null}
                    canEdit={!locked}
                    upload={uploadAttachment}
                    remove={deleteAttachment}
                  />
                );
              })}
            </ul>
          </Card>
        </div>

        <aside className="space-y-4">
          <Card title="بيانات البيع" bodyClassName="p-0">
            <dl className="divide-y divide-line text-body">
              {[
                ["العميل", <span key="c"><Link href={`/app/clients/${sale.customer.id}`} className="font-medium text-ink hover:text-petrol">{sale.customer.name}</Link> <Num className="text-caption text-slate">{fmtPhone(sale.customer.phone)}</Num></span>],
                ["المشروع", sale.project?.nameAr ?? "بلا مشروع"],
                ["المطوّر", sale.project?.developer.name ?? "-"],
                ["الوحدة", sale.unit ? <span key="u"><Num className="text-ink">{sale.unit.code}</Num>{unitBits && <span className="text-caption text-slate"> · {unitBits}</span>}</span> : "-"],
                ["تاريخ البيع", <Num key="d1">{fmtDate(sale.saleDate)}</Num>],
                ["دفعة الحجز", <Num key="d2">{fmtDate(sale.bookingPaymentDate)}</Num>],
                ["توقيع العقد", <Num key="d3">{fmtDate(sale.contractDate)}</Num>],
                ["سعر الصرف", <Num key="fx">{fmtNum(fx)} د.ع / $</Num>],
                ["أنشأه", <span key="cb">{who(sale.createdById) ?? (sale.leadId ? "خط المبيعات" : "-")} <Num className="text-caption text-slate">{fmtDate(sale.createdAt)}</Num></span>],
              ].map(([k, v]) => (
                <div key={String(k)} className="flex items-baseline justify-between gap-3 px-5 py-2.5">
                  <dt className="shrink-0 text-caption text-slate">{k}</dt>
                  <dd className="min-w-0 text-end text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card title="توزيع العمولة">
            <Waterfall
              data={{
                totalPriceIqd: num(sale.totalPriceIqd),
                fx,
                commissionPct: num(sale.commissionPct),
                commissionIqd: num(sale.commissionIqd),
                adminFeePct: num(sale.adminFeePct),
                adminFeeIqd: num(sale.adminFeeIqd),
                kickbackPct: num(sale.kickbackPct),
                kickbackIqd: num(sale.kickbackIqd),
                kickbackName: sale.kickbackName,
                topupPct: num(sale.topupPct),
                topupIqd: num(sale.topupIqd),
                topupAffectsPool: sale.topupAffectsPool,
                topupName: sale.topupName,
                netCommissionIqd: num(sale.netCommissionIqd),
                companyShareIqd: companyShare,
                splits: splits.map((s) => ({ name: s.name, role: s.role, baseMode: s.baseMode, percentage: num(s.percentage), baseIqd: num(s.baseIqd), amountIqd: s.amount })),
              }}
            />
          </Card>
          <Card title="مصدر الصفقة" bodyClassName="p-0">
            <ul className="divide-y divide-line text-body">
              {sale.lead ? (
                <li>
                  <Link href={`/app/leads/${sale.lead.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-paper/60">
                    <span>
                      <span className="block text-caption text-slate">الطلب الأصلي في خط المبيعات</span>
                      <span className="font-medium text-ink">{sale.lead.agent ? `وكيل الطلب: ${sale.lead.agent.name}` : "عرض الطلب"}</span>
                    </span>
                    <ArrowUpLeft className="size-4 text-slate" />
                  </Link>
                </li>
              ) : (
                <li className="px-5 py-3 text-caption text-slate">سُجّل البيع مباشرة من المالية، بلا طلب مرتبط.</li>
              )}
              {sale.notes && <li className="whitespace-pre-wrap px-5 py-3 text-caption text-slate"><span className="block text-ink">ملاحظات</span>{sale.notes}</li>}
              <li className="px-5 py-3 text-micro text-slate">آخر تحديث <bdi>{fmtDateTime(sale.updatedAt)}</bdi></li>
            </ul>
          </Card>
        </aside>
      </div>
    </>
  );
}

const extraCopy = {
  topup: {
    title: "تعزيز المطوّر (Top-up)", expected: "المتوقع من المطوّر", done: "المستلم", action: "تسجيل استلام", dialog: "تسجيل استلام التعزيز",
    submit: "تسجيل الاستلام", none: "لم يُستلم التعزيز بعد.", reset: "تصفير الاستلام", status: { PENDING: "لم يُستلم", PARTIAL: "مستلم جزئياً", RECEIVED: "مستلم بالكامل" },
  },
  kickback: {
    title: "عمولة خارجية (Kickback)", expected: "المستحق للطرف الخارجي", done: "المدفوع", action: "تسجيل دفع", dialog: "تسجيل دفع العمولة الخارجية",
    submit: "تسجيل الدفع", none: "لم تُدفع العمولة الخارجية بعد.", reset: "تصفير الدفع", status: { PENDING: "لم تُدفع", PARTIAL: "مدفوعة جزئياً", RECEIVED: "مدفوعة بالكامل" },
  },
} as const;

function ExtraSection({
  kind, saleId, draft, locked, fx, due, done, on, method, status, note,
}: {
  kind: "topup" | "kickback"; saleId: string; draft: boolean; locked: boolean; fx: number; due: number; done: number;
  on: Date | null; method: keyof typeof payMethodLabel | null; status: "PENDING" | "PARTIAL" | "RECEIVED"; note: React.ReactNode;
}) {
  const c = extraCopy[kind];
  const remaining = Math.max(0, round2(due - done));
  return (
    <Card title={c.title} actions={!draft && <Badge tone={devTone[status]}>{c.status[status]}</Badge>} bodyClassName="p-0">
      <div className="grid gap-px border-b border-line bg-line sm:grid-cols-3">
        {[
          { label: c.expected, value: due, cls: "text-ink" },
          { label: c.done, value: done, cls: done > 0 ? (kind === "topup" ? "text-gain" : "text-ink") : "text-ink" },
          { label: "المتبقي", value: remaining, cls: remaining > 0 ? "text-flag" : "text-slate" },
        ].map((x) => (
          <div key={x.label} className="bg-surface px-5 py-4">
            <p className="text-caption text-slate">{x.label}</p>
            <Num className={cx("mt-1 block font-display text-title font-semibold", x.cls)}>{fmtNum(x.value)}</Num>
            {fx > 0 && <Num className="text-micro text-slate">{fmtUsd(x.value / fx)}</Num>}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
        <p className="text-caption text-slate">{note}</p>
        {!draft && !locked && (
          <div className="flex items-center gap-2">
            {done > 0 && (
              <ConfirmButton action={resetSaleExtra} fields={{ saleId, kind }} variant="ghost" confirm={`${c.reset}؟ سيتغير رصيد الصندوق إن كان المبلغ محسوباً فيه.`}>
                {c.reset}
              </ConfirmButton>
            )}
            {remaining > 0.01 && (
              <MoneyDialog
                action={recordSaleExtra.bind(null, kind)}
                title={c.dialog}
                trigger={c.action}
                hidden={{ saleId }}
                max={remaining}
                suggested={remaining}
                defaultMethod={kind === "topup" ? "BANK" : "CASH"}
                submitLabel={c.submit}
                noNotes
              />
            )}
          </div>
        )}
      </div>
      <p className="border-t border-line px-5 py-3 text-caption text-slate">
        {done > 0 ? (
          <>آخر حركة <Num className="text-ink">{fmtDate(on)}</Num>{method && <> · {payMethodLabel[method]}</>} · المجموع <Num className="font-medium text-ink">{fmtIqd(done)}</Num></>
        ) : draft ? "متاح بعد تأكيد البيع." : c.none}
      </p>
    </Card>
  );
}
