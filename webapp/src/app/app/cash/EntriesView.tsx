import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { ChevronLeft, ChevronRight, Receipt, Search, Settings2, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { isManager, type AgencyUser } from "@/lib/session";
import { fmtNum, fmtUsd, num, round2 } from "@/lib/money";
import { fmtDate, isoDay } from "@/lib/format";
import { payMethodLabel } from "@/lib/labels";
import { Badge, Card, EmptyState, Field, Input, LinkButton, Num, PageHeader, Select, Stat, Table, Td, Th, btn, cx } from "@/components/ui";
import { ConfirmButton } from "@/components/client";
import { EntryDialog } from "./EntryDialog";
import { ReceiptCell, VoucherLink } from "./ReceiptCell";
import { dayDate, entryOptions, rangeFrom } from "./data";
import { deleteCashEntry } from "./actions";

const PAGE = 25;
/** USD of an entry; older rows saved before USD tracking have 0, so derive it from the stored rate. */
const usdOf = (e: { amountIqd: unknown; amountUsd: unknown; fxRateIqdPerUsd: unknown }) =>
  num(e.amountUsd) || (num(e.fxRateIqdPerUsd) ? round2(num(e.amountIqd) / num(e.fxRateIqdPerUsd)) : 0);
const METHODS = Object.keys(payMethodLabel) as (keyof typeof payMethodLabel)[];
export type EntriesSearch = { from?: string; to?: string; q?: string; cat?: string; method?: string; project?: string; page?: string };

/** Lintel CashEntriesPage: one direction of manual cash entries with filters and a category breakdown. */
export async function EntriesView({ user, direction, sp }: { user: AgencyUser; direction: "IN" | "OUT"; sp: EntriesSearch }) {
  const a = user.agencyId;
  const inbound = direction === "IN";
  const base = inbound ? "/app/cash/incomes" : "/app/cash/expenses";
  const { from, to } = rangeFrom(sp);
  const q = sp.q?.trim().slice(0, 100) || "";
  const method = METHODS.includes(sp.method as never) ? (sp.method as (typeof METHODS)[number]) : undefined;
  const page = Math.max(1, Number(sp.page) || 1);

  const scope: Prisma.CashEntryWhereInput = {
    agencyId: a,
    direction,
    entryDate: { gte: dayDate(from), lte: dayDate(to) },
    ...(method ? { method } : {}),
    ...(sp.project ? { projectId: sp.project } : {}),
    ...(q ? { OR: [{ description: { contains: q } }, { counterpartyName: { contains: q } }, { counterpartyUser: { name: { contains: q } } }] } : {}),
  };
  const where: Prisma.CashEntryWhereInput = { ...scope, ...(sp.cat ? { categoryId: sp.cat } : {}) };

  const [options, all, rows, catList] = await Promise.all([
    entryOptions(a, direction),
    // Totals + breakdown from the slim rows of the range. shortcut: loads every row in range, fine for an office's volume; move to groupBy if it grows.
    prisma.cashEntry.findMany({ where: scope, select: { categoryId: true, amountIqd: true, amountUsd: true, fxRateIqdPerUsd: true } }),
    prisma.cashEntry.findMany({
      where,
      orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: { category: { select: { name: true } }, counterpartyUser: { select: { name: true } }, project: { select: { nameAr: true } } },
    }),
    prisma.cashCategory.findMany({ where: { agencyId: a, direction }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const catNames = new Map(catList.map((c) => [c.id, c.name]));
  const matching = sp.cat ? all.filter((e) => e.categoryId === sp.cat) : all;
  const total = matching.length;
  const sumIqd = round2(matching.reduce((t, e) => t + num(e.amountIqd), 0));
  const sumUsd = round2(matching.reduce((t, e) => t + usdOf(e), 0));
  // Breakdown ignores the category filter so every category stays clickable.
  const agg = new Map<string, { v: number; n: number }>();
  for (const e of all) {
    const x = agg.get(e.categoryId) ?? { v: 0, n: 0 };
    x.v += num(e.amountIqd); x.n += 1;
    agg.set(e.categoryId, x);
  }
  const breakdown = [...agg].map(([id, x]) => ({ id, name: catNames.get(id) ?? "", v: round2(x.v), n: x.n })).sort((x, y) => y.v - x.v);
  const maxCat = Math.max(1, ...breakdown.map((b) => b.v));
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const manager = isManager(user.role);
  const hasFilter = Boolean(q || method || sp.project || sp.cat);

  const href = (patch: Partial<EntriesSearch>) => {
    const p = new URLSearchParams();
    const merged = { from, to, q, cat: sp.cat, method, project: sp.project, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, String(v));
    return `${base}?${p}`;
  };
  const top = breakdown[0];

  return (
    <>
      <PageHeader
        title={inbound ? "الإيرادات الأخرى" : "المصروفات"}
        description={
          inbound
            ? "إيرادات الصندوق التي تُسجَّل يدوياً، خارج عمولات المطوّرين التي تأتي من المبيعات."
            : "مصروفات المكتب المسجلة يدوياً من الصندوق، مع وصولاتها وسندات الصرف."
        }
        actions={
          <>
            {manager && <LinkButton href="/app/settings/cash" variant="ghost"><Settings2 className="size-4" /> التصنيفات</LinkButton>}
            <EntryDialog direction={direction} options={options} primary />
          </>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Stat label={inbound ? "إجمالي الإيرادات" : "إجمالي المصروفات"} value={<Num>{fmtNum(sumIqd)}</Num>} hint={<>د.ع · <Num>{fmtUsd(sumUsd)}</Num></>} />
        <Stat label="عدد الحركات" value={<Num>{total}</Num>} hint={<><bdi className="num">{fmtDate(dayDate(from))}</bdi> إلى <bdi className="num">{fmtDate(dayDate(to))}</bdi></>} />
        <Stat label="أكبر تصنيف" value={top ? <span className="text-title">{top.name}</span> : "—"} hint={top ? <Num>{fmtNum(top.v)} د.ع</Num> : "لا حركات في الفترة"} />
      </div>

      <form action={base} className="mb-5 flex flex-wrap items-end gap-3 rounded-[16px] bg-surface p-4 ring-1 ring-line/80">
        <Field label="من" className="w-40"><Input type="date" name="from" defaultValue={from} dir="ltr" className="num" /></Field>
        <Field label="إلى" className="w-40"><Input type="date" name="to" defaultValue={to} dir="ltr" className="num" /></Field>
        <Field label="بحث" className="min-w-40 flex-1"><Input name="q" defaultValue={q} placeholder="البيان أو الجهة" /></Field>
        <Field label="التصنيف" className="w-40">
          <Select name="cat" defaultValue={sp.cat ?? ""} placeholder="كل التصنيفات" options={[...catNames].map(([value, label]) => ({ value, label }))} />
        </Field>
        <Field label="الطريقة" className="w-36">
          <Select name="method" defaultValue={method ?? ""} placeholder="الكل" options={METHODS.map((m) => ({ value: m, label: payMethodLabel[m] }))} />
        </Field>
        <Field label="المشروع" className="w-40">
          <Select name="project" defaultValue={sp.project ?? ""} placeholder="كل المشاريع" options={options.projects.map((p) => ({ value: p.id, label: p.name }))} />
        </Field>
        <button className={btn("secondary")}><Search className="size-4" /> عرض</button>
        {hasFilter && <Link href={href({ q: "", cat: "", method: undefined, project: "" })} className={btn("ghost")}>مسح الفلاتر</Link>}
      </form>

        <Card title="حسب التصنيف" className="mb-5">
          {breakdown.length === 0 ? (
            <p className="py-6 text-center text-caption text-slate">لا حركات في الفترة.</p>
          ) : (
            <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2 xl:grid-cols-3">
              {breakdown.map((b) => {
                const active = sp.cat === b.id;
                return (
                  <li key={b.id}>
                    <Link href={href({ cat: active ? "" : b.id, page: undefined })} aria-current={active || undefined} className={cx("block rounded-s px-2 py-2 hover:bg-paper", active && "bg-petrol/5 ring-1 ring-petrol/30")}>
                      <div className="mb-1 flex items-center justify-between gap-3 text-caption">
                        <span className="text-ink">{b.name} <Num className="text-slate">({b.n})</Num></span>
                        <Num className="font-medium text-ink">{fmtNum(b.v)}</Num>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-paper">
                        <div className="h-full rounded-full bg-petrol/60" style={{ width: `${(b.v / maxCat) * 100}%` }} />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          {sp.cat && <Link href={href({ cat: "" })} className="mt-3 block text-caption text-petrol hover:underline">عرض كل التصنيفات</Link>}
        </Card>
        <div className="min-w-0">
          {rows.length === 0 ? (
            <div className="rounded-[16px] bg-surface ring-1 ring-line/80">
              <EmptyState
                icon={Receipt}
                title={hasFilter ? "لا نتائج مطابقة" : inbound ? "لا إيرادات في هذه الفترة" : "لا مصروفات في هذه الفترة"}
                description={hasFilter ? "غيّر الفلاتر أو امسحها لعرض كل الحركات." : "سجّل أول حركة لتظهر هنا ويتغير رصيد الصندوق."}
                action={hasFilter ? <LinkButton href={href({ q: "", cat: "", method: undefined, project: "" })} variant="secondary">مسح الفلاتر</LinkButton> : <EntryDialog direction={direction} options={options} primary />}
              />
            </div>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>التاريخ</Th>
                  <Th>التصنيف</Th>
                  <Th>{inbound ? "الدافع" : "المستلم"}</Th>
                  <Th>البيان</Th>
                  <Th className="!text-end">المبلغ</Th>
                  <Th><span className="sr-only">إجراءات</span></Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e.id} className="hover:bg-paper/50">
                    <Td className="text-caption text-slate">
                      <bdi className="num block">{fmtDate(e.entryDate)}</bdi>
                      <span className="text-micro">{payMethodLabel[e.method]}</span>
                    </Td>
                    <Td><Badge>{e.category.name}</Badge></Td>
                    <Td className="max-w-40 whitespace-normal text-ink">{e.counterpartyUser?.name ?? e.counterpartyName ?? <span className="text-slate">—</span>}</Td>
                    <Td className="max-w-60 whitespace-normal">
                      <span className="line-clamp-2 text-slate">{e.description || "—"}</span>
                      {e.project && <span className="block text-micro text-slate">{e.project.nameAr}</span>}
                    </Td>
                    <Td className="text-end">
                      <Num className={cx("block font-medium", inbound ? "text-gain" : "text-ink")}>{fmtNum(e.amountIqd)}</Num>
                      <Num className="block text-micro text-slate">{e.enteredCurrency === "USD" ? `${fmtUsd(e.amountUsd)} بسعر ${fmtNum(e.fxRateIqdPerUsd)}` : fmtUsd(usdOf(e))}</Num>
                    </Td>
                    <Td>
                      <div className="flex items-center justify-end">
                        <ReceiptCell url={e.receiptFile} entryId={e.id} canDelete={manager} />
                        <VoucherLink entryId={e.id} direction={direction} />
                        {manager && (
                          <>
                            <EntryDialog
                              direction={direction}
                              options={options}
                              entry={{
                                id: e.id, categoryId: e.categoryId, date: isoDay(e.entryDate), currency: e.enteredCurrency,
                                amount: e.enteredCurrency === "USD" ? num(e.amountUsd) : num(e.amountIqd), fxRate: num(e.fxRateIqdPerUsd),
                                counterpartyUserId: e.counterpartyUserId, counterpartyName: e.counterpartyName, projectId: e.projectId,
                                method: e.method, description: e.description, receiptUrl: e.receiptFile,
                              }}
                            />
                            <ConfirmButton action={deleteCashEntry} fields={{ id: e.id }} variant="ghost" confirm={`حذف هذه الحركة بمبلغ ${fmtNum(e.amountIqd)} د.ع؟ سيتغير رصيد الصندوق.`}>
                              <Trash2 className="size-4" aria-label="حذف" />
                            </ConfirmButton>
                          </>
                        )}
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          {pages > 1 && (
            <nav className="mt-4 flex items-center justify-between text-caption text-slate" aria-label="الصفحات">
              <span>صفحة <Num>{page}</Num> من <Num>{pages}</Num> · <Num>{total}</Num> حركة</span>
              <span className="flex gap-1">
                {page > 1 && <Link href={href({ page: String(page - 1) })} className={btn("secondary", "sm")}><ChevronRight className="size-4" /> السابق</Link>}
                {page < pages && <Link href={href({ page: String(page + 1) })} className={btn("secondary", "sm")}>التالي <ChevronLeft className="size-4" /></Link>}
              </span>
            </nav>
          )}
        </div>
    </>
  );
}
