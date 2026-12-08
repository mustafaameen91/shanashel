import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Filter, Landmark, Settings2, Wallet, X } from "lucide-react";
import { requireAgency, FINANCE, isManager } from "@/lib/session";
import { CASH_SOURCES, cashBalanceBoth, cashMovements, cashSums, companyShareAccrual, type CashSource } from "@/lib/finance";
import { fmtNum, fmtUsd, round2 } from "@/lib/money";
import { fmtDate } from "@/lib/format";
import { payMethodLabel } from "@/lib/labels";
import { Badge, EmptyState, Field, Input, LinkButton, Num, PageHeader, Select, Stat, Table, Td, Th, btn, cx } from "@/components/ui";
import { EntryDialog } from "./EntryDialog";
import { ReceiptCell, VoucherLink } from "./ReceiptCell";
import { dayDate, entryOptions, rangeFrom } from "./data";

const SRC: Record<CashSource, { label: string; dir: "IN" | "OUT"; item: string }> = {
  commission: { label: "عمولات المطوّرين", dir: "IN", item: "عمولة مطوّر" },
  topup: { label: "تعزيز المطوّر", dir: "IN", item: "تعزيز مطوّر (Top-up)" },
  manualIn: { label: "إيرادات أخرى", dir: "IN", item: "إيراد" },
  payout: { label: "دفعات حصص الفريق", dir: "OUT", item: "دفعة حصة عمولة" },
  kickback: { label: "عمولات خارجية", dir: "OUT", item: "عمولة خارجية (Kickback)" },
  manualOut: { label: "مصروفات", dir: "OUT", item: "مصروف" },
};
const ORDER: CashSource[] = ["commission", "topup", "manualIn", "payout", "kickback", "manualOut"];

type Search = { from?: string; to?: string; dir?: string; src?: string };

export default async function CashStatementPage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requireAgency(FINANCE);
  const a = user.agencyId;
  const sp = await searchParams;
  const { from, to } = rangeFrom(sp);
  const direction = sp.dir === "IN" || sp.dir === "OUT" ? (sp.dir as "IN" | "OUT") : undefined;
  const src = (CASH_SOURCES as readonly string[]).includes(sp.src ?? "") ? (sp.src as CashSource) : undefined;
  const filter = { direction, src };
  const dayBefore = new Date(dayDate(from).getTime() - 86_400_000);

  const [all, period, opening, rows, accrual, optIn, optOut] = await Promise.all([
    cashSums(a),
    cashSums(a, { from, to }),
    cashBalanceBoth(a, dayBefore, filter), // opening recomputed for the same slice as the rows
    cashMovements(a, { from, to, ...filter }),
    companyShareAccrual(a, dayDate(from), dayDate(to)),
    entryOptions(a, "IN"),
    entryOptions(a, "OUT"),
  ]);
  const balance = { iqd: all.netIqd, usd: all.netUsd };

  let running = opening.iqd, totalIn = 0, totalOut = 0;
  const statement: ((typeof rows)[number] & { running: number })[] = [];
  for (const r of rows) {
    if (r.direction === "IN") { running = round2(running + r.amountIqd); totalIn = round2(totalIn + r.amountIqd); }
    else { running = round2(running - r.amountIqd); totalOut = round2(totalOut + r.amountIqd); }
    statement.push({ ...r, running });
  }
  const filtered = Boolean(direction || src);
  const manager = isManager(user.role);

  const href = (patch: Partial<Search>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ from, to, dir: direction, src, ...patch })) if (v) p.set(k, v);
    return `/app/cash?${p}`;
  };

  return (
    <>
      <PageHeader
        title="الصندوق"
        description="رصيد الشركة محسوب من الحركات الفعلية: الإيرادات والمصروفات اليدوية، عمولات وتعزيزات المطوّرين، العمولات الخارجية، ودفعات حصص الفريق."
        actions={
          <>
            {manager && <LinkButton href="/app/settings/cash" variant="ghost"><Settings2 className="size-4" /> التصنيفات</LinkButton>}
            <EntryDialog direction="IN" options={optIn} />
            <EntryDialog direction="OUT" options={optOut} primary />
          </>
        }
      />

      <div className="mb-6 grid items-stretch gap-3 lg:grid-cols-[minmax(260px,1fr)_2fr]">
        <section className="flex flex-col rounded-[16px] bg-surface px-6 py-5 ring-1 ring-line/80">
          <p className="flex items-center gap-2 text-body text-slate"><Wallet className="size-4" /> الرصيد الحالي</p>
          <p className={cx("mt-2 font-display text-displayL font-bold", balance.iqd < 0 ? "text-flag" : "text-ink")}>
            <Num>{fmtNum(balance.iqd)}</Num> <span className="text-bodyL font-normal text-slate">د.ع</span>
          </p>
          <p className="text-body text-slate"><Num>{balance.usd < 0 ? "−" : ""}{fmtUsd(Math.abs(balance.usd))}</Num></p>
          <p className="mt-auto pt-3 text-caption text-slate">كل الحركات منذ البداية. الدولار محسوب بسعر صرف كل حركة.</p>
        </section>
        <div className="grid gap-3 sm:grid-cols-2">
          <Stat label="المقبوض في الفترة" value={<Num className="text-gain">{fmtNum(period.inIqd)}</Num>} hint={<>منذ البداية <Num>{fmtNum(all.inIqd)}</Num></>} icon={ArrowDownLeft} />
          <Stat label="المصروف في الفترة" value={<Num className="text-flag">{fmtNum(period.outIqd)}</Num>} hint={<>منذ البداية <Num>{fmtNum(all.outIqd)}</Num></>} icon={ArrowUpRight} />
          <Stat label="صافي الفترة" value={<Num className={period.netIqd < 0 ? "text-flag" : "text-ink"}>{fmtNum(period.netIqd)}</Num>} hint="المقبوض ناقص المصروف" />
          <Stat label="حصة الشركة المستحقة" value={<Num>{fmtNum(accrual)}</Num>} hint="من المبيعات المؤكدة في الفترة، استُلمت أم لا" />
        </div>
      </div>

      <section className="mb-6" aria-label="مصادر الحركة">
        <div className="mb-3 flex flex-wrap items-baseline gap-3">
          <h2 className="font-display text-title font-semibold text-ink">مصادر الحركة</h2>
          <span className="text-caption text-slate">أرقام الفترة. اضغط على مصدر لعرض حركاته فقط.</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {ORDER.map((k) => {
            const s = SRC[k], v = period.bySrc[k], on = src === k;
            return (
              <Link
                key={k}
                href={href({ src: on ? undefined : k, dir: undefined })}
                aria-pressed={on}
                className={cx("rounded-[16px] bg-surface px-5 py-4 ring-1 transition-colors hover:ring-petrol/40", on ? "ring-2 ring-petrol" : "ring-line/80")}
              >
                <span className="flex items-center justify-between text-body text-slate">
                  {s.label} {on && <Filter className="size-4 text-petrol" aria-hidden />}
                </span>
                <Num className={cx("mt-2 block font-display text-title font-semibold", s.dir === "IN" ? "text-gain" : "text-flag")}>
                  {s.dir === "IN" ? "+" : "−"}{fmtNum(v.iqd)}
                </Num>
                <span className="mt-1 block text-caption text-slate">
                  <Num>{v.count}</Num> حركة · منذ البداية <Num>{fmtNum(all.bySrc[k].iqd)}</Num>
                </span>
              </Link>
            );
          })}
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-s bg-paper px-4 py-3 text-caption text-slate" aria-label="معادلة الرصيد">
          {ORDER.map((k, i) => (
            <span key={k} className="flex items-center gap-2">
              {i > 0 && <span className="font-medium text-ink">{SRC[k].dir === "IN" ? "+" : "−"}</span>}
              <span>{SRC[k].label} <Num className={SRC[k].dir === "IN" ? "text-gain" : "text-flag"}>{fmtNum(all.bySrc[k].iqd)}</Num></span>
            </span>
          ))}
          <span className="font-medium text-ink">=</span>
          <Num className="font-display font-semibold text-ink">{fmtNum(balance.iqd)}</Num>
        </p>
      </section>

      <form action="/app/cash" className="mb-4 flex flex-wrap items-end gap-3 rounded-[16px] bg-surface p-4 ring-1 ring-line/80">
        <Field label="من" className="w-40"><Input type="date" name="from" defaultValue={from} dir="ltr" className="num" /></Field>
        <Field label="إلى" className="w-40"><Input type="date" name="to" defaultValue={to} dir="ltr" className="num" /></Field>
        <Field label="الاتجاه" className="w-36">
          <Select name="dir" defaultValue={direction ?? ""} placeholder="الكل" options={[{ value: "IN", label: "قبض" }, { value: "OUT", label: "صرف" }]} />
        </Field>
        <Field label="المصدر" className="w-48">
          <Select name="src" defaultValue={src ?? ""} placeholder="كل المصادر" options={ORDER.map((k) => ({ value: k, label: SRC[k].label }))} />
        </Field>
        <button className={btn("secondary")}>عرض</button>
        {filtered && <Link href={href({ dir: undefined, src: undefined })} className={btn("ghost")}><X className="size-4" /> كل الحركات</Link>}
      </form>
      {filtered && (
        <p className="mb-3 text-caption text-slate">
          الكشف مفلتر: رصيد البداية والرصيد الجاري محسوبان لهذه الحركات فقط، وليسا رصيد الصندوق الفعلي.
        </p>
      )}

      {statement.length === 0 ? (
        <div className="rounded-[16px] bg-surface ring-1 ring-line/80">
          <EmptyState
            icon={Landmark}
            title="لا حركات في هذه الفترة"
            description="سجّل إيراداً أو مصروفاً، أو سجّل دفعة أو استلاماً من صفحة البيع وستظهر هنا تلقائياً."
            action={<EntryDialog direction="OUT" options={optOut} primary />}
          />
        </div>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>التاريخ</Th>
              <Th>البيان</Th>
              <Th>الجهة</Th>
              <Th className="!text-end">قبض</Th>
              <Th className="!text-end">صرف</Th>
              <Th className="!text-end">الرصيد</Th>
              <Th><span className="sr-only">الوصل والسند</span></Th>
            </tr>
          </thead>
          <tbody>
            <tr className="bg-paper/40">
              <Td className="text-caption text-slate"><bdi className="num">{fmtDate(dayDate(from))}</bdi></Td>
              <Td className="font-medium text-slate">{filtered ? "رصيد بداية الفترة (للحركات المعروضة)" : "رصيد بداية الفترة"}</Td>
              <Td /><Td /><Td />
              <Td className="text-end">
                <Num className="block font-medium text-ink">{fmtNum(opening.iqd)}</Num>
                <Num className="block text-micro text-slate">{fmtUsd(opening.usd)}</Num>
              </Td>
              <Td />
            </tr>
            {statement.map((r) => {
              const s = SRC[r.src];
              const manual = r.src === "manualIn" || r.src === "manualOut";
              return (
                <tr key={`${r.src}-${r.srcId}`} className="hover:bg-paper/50">
                  <Td className="text-caption text-slate">
                    <bdi className="num block">{fmtDate(r.onDate)}</bdi>
                    {r.method && <span className="text-micro">{payMethodLabel[r.method as keyof typeof payMethodLabel]}</span>}
                  </Td>
                  <Td className="min-w-56 max-w-80 whitespace-normal">
                    <Badge tone={r.direction === "IN" ? "gain" : "neutral"} className="mb-1">{s.label}</Badge>
                    <span className="block font-medium text-ink">{manual ? r.label : s.item}
                    {r.saleId && (
                      <> · <Link href={`/app/sales/${r.saleId}`} className="text-petrol hover:underline"><Num>{r.saleRef ?? "البيع"}</Num></Link></>
                    )}</span>
                    {r.description && <span className="block truncate text-caption text-slate">{r.description}</span>}
                    {r.projectName && <span className="block text-micro text-slate">{r.projectName}</span>}
                  </Td>
                  <Td className="max-w-36 whitespace-normal text-slate">{r.counterparty ?? "—"}</Td>
                  <Td className="text-end">{r.direction === "IN" && <Num className="font-medium text-gain">{fmtNum(r.amountIqd)}</Num>}</Td>
                  <Td className="text-end">{r.direction === "OUT" && <Num className="font-medium text-flag">{fmtNum(r.amountIqd)}</Num>}</Td>
                  <Td className="text-end"><Num className={cx("text-ink", r.running < 0 && "text-flag")}>{fmtNum(r.running)}</Num></Td>
                  <Td>
                    <div className="flex items-center justify-end">
                      {(manual || r.receiptUrl) && <ReceiptCell url={r.receiptUrl} />}
                      {manual && <VoucherLink entryId={r.srcId} direction={r.direction} />}
                    </div>
                  </Td>
                </tr>
              );
            })}
            <tr className="bg-paper/60 font-medium">
              <Td><Num className="text-caption text-slate">{statement.length} حركة</Num></Td>
              <Td className="text-ink">{filtered ? "مجموع الحركات المعروضة" : "المجموع ورصيد نهاية الفترة"}</Td>
              <Td />
              <Td className="text-end"><Num className="text-gain">{fmtNum(totalIn)}</Num></Td>
              <Td className="text-end"><Num className="text-flag">{fmtNum(totalOut)}</Num></Td>
              <Td className="text-end"><Num className="font-display font-semibold text-ink">{fmtNum(running)}</Num></Td>
              <Td />
            </tr>
          </tbody>
        </Table>
      )}
      <p className="mt-3 text-caption text-slate">
        عمولات المطوّرين، تعزيز المطوّر، العمولات الخارجية ودفعات الحصص تأتي من المبيعات المؤكدة وتُعدَّل من صفحة البيع. المسودات لا تدخل الصندوق.
        لتعديل أو حذف حركة يدوية افتح <Link href="/app/cash/expenses" className="text-petrol hover:underline">المصروفات</Link> أو <Link href="/app/cash/incomes" className="text-petrol hover:underline">الإيرادات الأخرى</Link>.
      </p>
    </>
  );
}
