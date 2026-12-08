import { Coins, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, FINANCE, isManager } from "@/lib/session";
import { num, round2 } from "@/lib/money";
import { fmtDate, isoDay } from "@/lib/format";
import { Card, EmptyState, Field, Input, Num, PageHeader, Table, Td, Th, cx } from "@/components/ui";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/client";
import { deleteFxRate, saveFxRate } from "./actions";

const fmtRate = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: 2 });

export default async function FxRatesPage() {
  const user = await requireAgency(FINANCE);
  const rates = await prisma.fxRate.findMany({ where: { agencyId: user.agencyId }, orderBy: { rateDate: "desc" }, take: 365 });
  const rows = rates.map((r, i) => {
    const v = num(r.iqdPerUsd);
    const prev = rates[i + 1] ? num(rates[i + 1].iqdPerUsd) : null;
    return { id: r.id, date: r.rateDate, v, diff: prev == null ? null : round2(v - prev) };
  });
  const latest = rows[0];
  const manager = isManager(user.role);

  return (
    <>
      <PageHeader title="أسعار الصرف" description="سعر الدولار بالدينار الذي تعتمده الشركة. يُستخدم تلقائياً في حركات الصندوق بالدولار حسب تاريخ الحركة." />
      <div className="mb-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Card title="آخر سعر">
          {latest ? (
            <>
              <p className="font-display text-displayL font-bold text-ink"><Num>{fmtRate(latest.v)}</Num> <span className="text-bodyL font-normal text-slate">د.ع لكل دولار</span></p>
              <p className="mt-1 text-caption text-slate">
                بتاريخ <bdi className="num">{fmtDate(latest.date)}</bdi>
                {latest.diff != null && latest.diff !== 0 && (
                  <> · <Num className={latest.diff > 0 ? "text-flag" : "text-gain"}>{latest.diff > 0 ? "+" : "−"}{fmtRate(Math.abs(latest.diff))}</Num> عن السعر السابق</>
                )}
              </p>
            </>
          ) : (
            <p className="text-body text-slate">لم يُسجَّل أي سعر بعد. الحركات بالدولار تحتاج سعراً مسجلاً أو سعراً يُدخل يدوياً.</p>
          )}
        </Card>
        <Card title="تسجيل سعر ليوم">
          <ActionForm action={saveFxRate} className="flex flex-wrap items-end gap-3">
            <Field label="التاريخ" className="w-44"><Input type="date" name="rateDate" required defaultValue={isoDay(new Date())} dir="ltr" className="num" /></Field>
            <Field label="دينار لكل دولار" className="w-44"><Input name="iqdPerUsd" required inputMode="decimal" dir="ltr" className="num" placeholder={latest ? String(latest.v) : "1310"} /></Field>
            <SubmitButton>حفظ السعر</SubmitButton>
          </ActionForm>
          <p className="mt-2 text-micro text-slate">إذا كان لليوم سعر مسجل يُستبدل بالسعر الجديد.</p>
        </Card>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-[16px] bg-surface ring-1 ring-line/80">
          <EmptyState icon={Coins} title="لا أسعار مسجلة" description="سجّل سعر اليوم من النموذج في الأعلى." />
        </div>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>التاريخ</Th>
              <Th className="!text-end">السعر (د.ع)</Th>
              <Th className="!text-end">التغيّر عن السابق</Th>
              {manager && <Th><span className="sr-only">حذف</span></Th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-paper/50">
                <Td><bdi className="num">{fmtDate(r.date)}</bdi></Td>
                <Td className="text-end"><Num className="font-medium text-ink">{fmtRate(r.v)}</Num></Td>
                <Td className="text-end">
                  {r.diff == null || r.diff === 0 ? (
                    <span className="text-caption text-slate">{r.diff == null ? "—" : "بلا تغيير"}</span>
                  ) : (
                    <Num className={cx("text-caption font-medium", r.diff > 0 ? "text-flag" : "text-gain")}>{r.diff > 0 ? "+" : "−"}{fmtRate(Math.abs(r.diff))}</Num>
                  )}
                </Td>
                {manager && (
                  <Td className="text-end">
                    <ConfirmButton action={deleteFxRate} fields={{ id: r.id }} variant="ghost" confirm={`حذف سعر يوم ${fmtDate(r.date)}؟`}>
                      <Trash2 className="size-4" aria-label="حذف" />
                    </ConfirmButton>
                  </Td>
                )}
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
