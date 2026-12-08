import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { ChevronLeft, ChevronRight, FileClock, HandCoins, Landmark, Lock, Plus, ReceiptText, Search, TrendingUp, Users } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, FINANCE } from "@/lib/session";
import { fmtCompact, fmtNum, fmtUsd, num, round2 } from "@/lib/money";
import { fmtDate } from "@/lib/format";
import { moneyStatusLabel } from "@/lib/labels";
import { currentPeriod, monthRange, validPeriod } from "@/lib/sales";
import { Badge, EmptyState, LinkButton, Num, PageHeader, Stat, Table, Tabs, Td, Th, btn, cx, inputClass, type Tone } from "@/components/ui";
import { Select } from "@/components/select";

const devTone: Record<string, Tone> = { PENDING: "warn", PARTIAL: "petrol", RECEIVED: "gain" };
const monthName = (p: string) => new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { month: "long", year: "numeric", timeZone: "UTC" }).format(monthRange(p).start);

const PAGE_SIZES = [25, 50, 100];
const DEV = ["PENDING", "PARTIAL", "RECEIVED"] as const;
const isDay = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);

type SP = { tab?: string; month?: string; project?: string; q?: string; dev?: string; from?: string; to?: string; page?: string; size?: string };

export default async function SalesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireAgency(FINANCE);
  const a = user.agencyId;
  const sp = await searchParams;
  const tab = sp.tab === "drafts" || sp.tab === "all" ? sp.tab : "confirmed";
  const month = validPeriod(sp.month);
  const from = isDay(sp.from);
  const to = isDay(sp.to);
  const q = sp.q?.trim().slice(0, 80) || undefined;
  const dev = DEV.find((d) => d === sp.dev);
  const size = PAGE_SIZES.includes(Number(sp.size)) ? Number(sp.size) : 25;
  const stripPeriod = month ?? currentPeriod();
  const { start, end } = monthRange(stripPeriod);

  // Phones are stored as +9647…; a typed 0770… should still match.
  const phoneQ = q?.replace(/[\s-]/g, "").replace(/^0/, "");
  const filter: Prisma.SaleWhereInput = {
    agencyId: a,
    ...(month ? { saleDate: { gte: monthRange(month).start, lt: monthRange(month).end } } : {}),
    ...(from || to ? { saleDate: { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(to) } : {}) } } : {}),
    ...(sp.project ? { projectId: sp.project } : {}),
    ...(dev ? { devCommissionStatus: dev } : {}),
    ...(q
      ? {
          OR: [
            { refNo: { contains: q } },
            { customer: { name: { contains: q } } },
            ...(phoneQ ? [{ customer: { phone: { contains: phoneQ } } }] : []),
            { unit: { code: { contains: q } } },
          ],
        }
      : {}),
  };
  const listWhere: Prisma.SaleWhereInput = { ...filter, ...(tab === "confirmed" ? { status: "CONFIRMED" } : tab === "drafts" ? { status: "DRAFT" } : {}) };
  const confirmedMonth = { agencyId: a, status: "CONFIRMED" as const, saleDate: { gte: start, lt: end } };

  const [total, footer] = await Promise.all([
    prisma.sale.count({ where: listWhere }),
    prisma.sale.aggregate({ where: listWhere, _sum: { totalPriceIqd: true, netCommissionIqd: true, companyShareIqd: true } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(pages, Math.max(1, Number(sp.page) || 1));

  const [sales, counts, projects, monthAgg, unpaid, unpaidPayments, devOpen] = await Promise.all([
    prisma.sale.findMany({
      where: listWhere,
      orderBy: tab === "drafts" ? [{ createdAt: "desc" }] : [{ saleDate: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * size,
      take: size,
      include: {
        customer: { select: { id: true, name: true } },
        project: { select: { nameAr: true } },
        unit: { select: { code: true } },
        lead: { select: { agent: { select: { name: true } } } },
        splits: { orderBy: { position: "asc" }, select: { paidAt: true, role: true, recipientName: true, user: { select: { name: true } } } },
      },
    }),
    prisma.sale.groupBy({ by: ["status"], where: filter, _count: true }),
    prisma.project.findMany({ where: { agencyId: a }, orderBy: { nameAr: "asc" }, select: { id: true, nameAr: true } }),
    prisma.sale.aggregate({ where: confirmedMonth, _sum: { totalPriceIqd: true, netCommissionIqd: true, companyShareIqd: true }, _count: true }),
    prisma.commissionSplit.aggregate({ where: { agencyId: a, paidAt: null, sale: { status: "CONFIRMED" } }, _sum: { amountIqd: true }, _count: true }),
    prisma.splitPayment.aggregate({ where: { agencyId: a, split: { paidAt: null, sale: { status: "CONFIRMED" } } }, _sum: { amountIqd: true } }),
    prisma.sale.findMany({
      where: { agencyId: a, status: "CONFIRMED", devCommissionStatus: { not: "RECEIVED" } },
      select: { commissionIqd: true, adminFeeIqd: true, receipts: { select: { amountIqd: true } } },
    }),
  ]);

  const count = (s?: "CONFIRMED" | "DRAFT") => counts.filter((c) => !s || c.status === s).reduce((n, c) => n + c._count, 0);
  const outstanding = round2(num(unpaid._sum.amountIqd) - num(unpaidPayments._sum.amountIqd));
  const devPending = round2(devOpen.reduce((t, s) => t + num(s.commissionIqd) - num(s.adminFeeIqd) - s.receipts.reduce((r, x) => r + num(x.amountIqd), 0), 0));
  const qs = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { tab, month: month ?? undefined, project: sp.project, q, dev, from, to, size: size === 25 ? undefined : String(size), page: page > 1 ? String(page) : undefined, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v && !(k === "tab" && v === "confirmed")) p.set(k, v);
    const s = p.toString();
    return `/app/sales${s ? `?${s}` : ""}`;
  };
  const filtered = !!(month || sp.project || q || dev || from || to);
  const clear = { month: undefined, project: undefined, q: undefined, dev: undefined, from: undefined, to: undefined, page: undefined };

  return (
    <>
      <PageHeader
        title="المبيعات والعمولات"
        description="كل صفقة مع توزيع عمولتها، ما دُفع للفريق، وما استُلم من المطوّر."
        actions={<LinkButton href="/app/sales/new"><Plus className="size-4" /> بيع جديد</LinkButton>}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={`قيمة مبيعات ${monthName(stripPeriod)}`} value={fmtCompact(monthAgg._sum.totalPriceIqd)} hint={<><Num>{monthAgg._count}</Num> صفقة مؤكدة</>} icon={TrendingUp} />
        <Stat label="صافي العمولة للشهر" value={fmtCompact(monthAgg._sum.netCommissionIqd)} hint={<>حصة الشركة {fmtCompact(monthAgg._sum.companyShareIqd)}</>} icon={HandCoins} />
        <Stat label="مستحق للفريق" value={fmtCompact(outstanding)} hint={<><Num>{unpaid._count}</Num> حصة لم تُسدَّد بالكامل</>} icon={Users} />
        <Stat label="عمولة مطوّرين لم تُستلم" value={fmtCompact(devPending)} hint={<><Num>{devOpen.length}</Num> صفقة بانتظار التحصيل</>} icon={Landmark} />
      </div>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
        <form className="flex flex-wrap items-end gap-2" action="/app/sales">
          {tab !== "confirmed" && <input type="hidden" name="tab" value={tab} />}
          {size !== 25 && <input type="hidden" name="size" value={size} />}
          <label className="block">
            <span className="mb-1 block text-caption text-slate">بحث</span>
            <span className="relative block">
              <Search className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-slate" />
              <input type="search" name="q" defaultValue={q ?? ""} placeholder="المرجع، العميل، الهاتف، رقم الوحدة" className={cx(inputClass, "!w-72 ps-9")} />
            </span>
          </label>
          <label className="block">
            <span className="mb-1 block text-caption text-slate">المشروع</span>
            <Select name="project" defaultValue={sp.project ?? ""} className={cx(inputClass, "!w-48 pe-8")}>
              <option value="">كل المشاريع</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.nameAr}</option>)}
            </Select>
          </label>
          {tab !== "drafts" && (
            <label className="block">
              <span className="mb-1 block text-caption text-slate">عمولة المطوّر</span>
              <Select name="dev" defaultValue={dev ?? ""} className={cx(inputClass, "!w-40 pe-8")}>
                <option value="">كل الحالات</option>
                {DEV.map((d) => <option key={d} value={d}>{moneyStatusLabel[d]}</option>)}
              </Select>
            </label>
          )}
          <label className="block">
            <span className="mb-1 block text-caption text-slate">من تاريخ</span>
            <input type="date" name="from" defaultValue={from ?? ""} className={cx(inputClass, "num !w-40")} dir="ltr" />
          </label>
          <label className="block">
            <span className="mb-1 block text-caption text-slate">إلى تاريخ</span>
            <input type="date" name="to" defaultValue={to ?? ""} className={cx(inputClass, "num !w-40")} dir="ltr" />
          </label>
          <button className={btn("secondary")}>تصفية</button>
          {filtered && <Link href={qs(clear)} className={btn("ghost")}>مسح التصفية</Link>}
        </form>
      </div>

      <div className="mt-4">
        <Tabs
          active={tab}
          items={[
            { key: "confirmed", label: "مؤكدة", href: qs({ tab: "confirmed", page: undefined }), count: count("CONFIRMED") },
            { key: "drafts", label: "مسودات من خط المبيعات", href: qs({ tab: "drafts", page: undefined }), count: count("DRAFT") },
            { key: "all", label: "الكل", href: qs({ tab: "all", page: undefined }), count: count() },
          ]}
        />
        {tab === "drafts" && sales.length > 0 && (
          <p className="-mt-2 mb-4 flex items-center gap-2 text-caption text-slate">
            <FileClock className="size-4 shrink-0" /> عند نقل طلب إلى مرحلة «تم البيع» في خط المبيعات تُنشأ مسودة هنا تلقائياً. راجع أرقامها وحصصها ثم أكّدها لتدخل الحسابات.
          </p>
        )}

        {sales.length === 0 ? (
          <div className="rounded-m border border-line bg-surface">
            {tab === "drafts" ? (
              <EmptyState
                icon={FileClock}
                title="لا مسودات بانتظار المراجعة"
                description="عند كسب أي طلب في خط المبيعات تُنشأ مسودة بيع هنا تلقائياً ببيانات العميل والمشروع، لتراجعها وتؤكدها."
                action={<LinkButton href="/app/pipeline" variant="secondary">فتح خط المبيعات</LinkButton>}
              />
            ) : (
              <EmptyState
                icon={ReceiptText}
                title={filtered ? "لا مبيعات تطابق التصفية" : "لا مبيعات مسجلة بعد"}
                description={filtered ? "جرّب شهراً آخر أو مشروعاً آخر." : "سجّل أول صفقة لترى توزيع العمولة على الفريق والشركة."}
                action={filtered ? <LinkButton href={qs(clear)} variant="secondary">مسح التصفية</LinkButton> : <LinkButton href="/app/sales/new"><Plus className="size-4" /> بيع جديد</LinkButton>}
              />
            )}
          </div>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>المرجع</Th>
                <Th>التاريخ</Th>
                <Th>العميل</Th>
                <Th>المشروع / الوحدة</Th>
                <Th className="!text-end">سعر البيع</Th>
                <Th className="!text-end">صافي العمولة</Th>
                <Th className="!text-end">حصة الشركة</Th>
                <Th>عمولة المطوّر</Th>
                <Th>صرف الحصص</Th>
                <Th className="w-8"><span className="sr-only">القفل</span></Th>
              </tr>
            </thead>
            <tbody>
              {sales.map((s) => {
                const paid = s.splits.filter((x) => x.paidAt).length;
                const total = s.splits.length;
                const draft = s.status === "DRAFT";
                const agents = s.splits.filter((x) => x.role === "AGENT").map((x) => x.user?.name ?? x.recipientName).filter(Boolean);
                const fx = num(s.fxRateIqdPerUsd);
                const share = num(s.companyShareIqd);
                return (
                  <tr key={s.id} className="group transition-colors hover:bg-paper/60">
                    <Td>
                      <Link href={`/app/sales/${s.id}`} className="font-medium text-petrol hover:underline">
                        {draft ? <Badge tone="warn">مسودة</Badge> : <Num>{s.refNo}</Num>}
                      </Link>
                    </Td>
                    <Td className="whitespace-nowrap text-caption text-slate"><bdi>{fmtDate(s.saleDate)}</bdi></Td>
                    <Td>
                      <Link href={`/app/sales/${s.id}`} className="font-medium text-ink hover:text-petrol">{s.customer.name}</Link>
                      {agents.length > 0 ? <p className="text-micro text-slate">{agents.join("، ")}</p> : draft && s.lead?.agent && <p className="text-micro text-slate">الوكيل: {s.lead.agent.name}</p>}
                    </Td>
                    <Td>
                      <p className="text-ink">{s.project?.nameAr ?? <span className="text-slate">بلا مشروع</span>}</p>
                      {s.unit && <Num className="text-caption text-slate">{s.unit.code}</Num>}
                    </Td>
                    <Td className="text-end"><Num className="text-ink">{fmtNum(s.totalPriceIqd)}</Num></Td>
                    <Td className="text-end">
                      <Num className="block font-medium text-ink">{fmtNum(s.netCommissionIqd)}</Num>
                      {fx > 0 && <Num className="block text-micro text-slate">{fmtUsd(num(s.netCommissionIqd) / fx)}</Num>}
                    </Td>
                    <Td className="text-end"><Num className={cx("font-medium", share < 0 ? "text-flag" : "text-gain")}>{fmtNum(share)}</Num></Td>
                    <Td>{draft ? <LinkButton href={`/app/sales/${s.id}/edit`} size="sm">إكمال</LinkButton> : <Badge tone={devTone[s.devCommissionStatus]}>{moneyStatusLabel[s.devCommissionStatus]}</Badge>}</Td>
                    <Td>
                      {total === 0 || draft ? (
                        <span className="text-caption text-slate">{total === 0 ? "بلا حصص" : <><Num>{total}</Num> حصص</>}</span>
                      ) : (
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-paper ring-1 ring-inset ring-line">
                            <div className={cx("h-full rounded-full", paid === total ? "bg-gain" : "bg-petrol")} style={{ width: `${(paid / total) * 100}%` }} />
                          </div>
                          <Num className="text-caption text-slate">{paid}/{total}</Num>
                        </div>
                      )}
                    </Td>
                    <Td>{s.lockedAt && <Lock className="size-4 text-slate" aria-label="مقفل" />}</Td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-line bg-paper/60 font-medium">
                <td colSpan={4} className="whitespace-nowrap px-4 py-3.5 ps-6 text-caption text-slate">المجموع لـ <Num>{total}</Num> صفقة مطابقة</td>
                <Td className="text-end"><Num className="text-ink">{fmtNum(footer._sum.totalPriceIqd)}</Num></Td>
                <Td className="text-end"><Num className="text-ink">{fmtNum(footer._sum.netCommissionIqd)}</Num></Td>
                <Td className="text-end"><Num className={num(footer._sum.companyShareIqd) < 0 ? "text-flag" : "text-gain"}>{fmtNum(footer._sum.companyShareIqd)}</Num></Td>
                <td colSpan={3} />
              </tr>
            </tfoot>
          </Table>
        )}
        {total > PAGE_SIZES[0] && (
          <nav className="mt-4 flex flex-wrap items-center justify-between gap-3 text-caption text-slate" aria-label="الصفحات">
            <span className="flex items-center gap-2">
              عرض
              {PAGE_SIZES.map((n) => (
                <Link key={n} href={qs({ size: n === 25 ? undefined : String(n), page: undefined })} className={cx("num rounded-s px-2 py-1", n === size ? "bg-petrol/10 font-medium text-petrol" : "hover:text-ink")}>{n}</Link>
              ))}
              في الصفحة
            </span>
            <span className="flex items-center gap-2">
              {page > 1 ? <Link href={qs({ page: page === 2 ? undefined : String(page - 1) })} className={btn("ghost", "sm")} aria-label="السابقة"><ChevronRight className="size-4" /></Link> : <span className="size-8" />}
              <span>صفحة <Num>{page}</Num> من <Num>{pages}</Num></span>
              {page < pages ? <Link href={qs({ page: String(page + 1) })} className={btn("ghost", "sm")} aria-label="التالية"><ChevronLeft className="size-4" /></Link> : <span className="size-8" />}
            </span>
          </nav>
        )}
      </div>
    </>
  );
}
