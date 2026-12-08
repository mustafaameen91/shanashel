import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { ChevronLeft, ChevronRight, Search, Users } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, isAgent, isCrm } from "@/lib/session";
import { ago, fmtDate, fmtPhone } from "@/lib/format";
import { Avatar, EmptyState, Input, LinkButton, Num, PageHeader, Select, Table, Td, Th, btn, cx } from "@/components/ui";
import { TagChip } from "@/components/crm/TagChips";
import { WhatsAppButton } from "@/components/crm/WhatsAppButton";
import { NewClientDialog } from "./client-dialogs";

const PAGE = 25;
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export default async function ClientsPage({ searchParams }: PageProps<"/app/clients">) {
  const user = await requireAgency();
  const sp = await searchParams;
  const q = str(sp.q);
  const tagId = str(sp.tag);
  const page = Math.max(1, Number(str(sp.page)) || 1);
  const agent = isAgent(user.role);
  const mine: Prisma.LeadWhereInput = agent ? { agentId: user.id } : {};
  const digits = q.replace(/\D/g, "").replace(/^(00964|964|0)/, "");

  const base: Prisma.ClientWhereInput = { agencyId: user.agencyId, ...(agent ? { leads: { some: mine } } : {}) };
  const where: Prisma.ClientWhereInput = {
    ...base,
    ...(tagId ? { tags: { some: { id: tagId } } } : {}),
    ...(q
      ? { OR: [{ name: { contains: q } }, { email: { contains: q } }, ...(digits.length >= 3 ? [{ phone: { contains: digits } }, { altPhone: { contains: digits } }] : [])] }
      : {}),
  };
  const [clients, total, all, tags, templates] = await Promise.all([
    prisma.client.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: {
        tags: { select: { id: true, name: true, color: true }, orderBy: { name: "asc" } },
        _count: { select: { leads: { where: mine } } },
        activities: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } },
      },
    }),
    prisma.client.count({ where }),
    prisma.client.count({ where: base }),
    prisma.tag.findMany({ where: { agencyId: user.agencyId }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.whatsappTemplate.findMany({ where: { agencyId: user.agencyId }, orderBy: [{ sort: "asc" }, { name: "asc" }], select: { id: true, name: true, body: true } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const href = (p: number) => `/app/clients?${new URLSearchParams({ ...(q ? { q } : {}), ...(tagId ? { tag: tagId } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;
  const filtered = !!(q || tagId);

  const newBtn = agent ? <LinkButton href="/app/leads?new=1">طلب جديد</LinkButton> : <NewClientDialog />;

  return (
    <>
      <PageHeader
        title="العملاء"
        description={agent ? "العملاء الذين لديك طلبات معهم." : <>سجل عملاء الشركة: <Num>{all}</Num> عميل.</>}
        actions={newBtn}
      />

      <form action="/app/clients" className="mb-5 flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate" />
          <Input name="q" defaultValue={q} placeholder="ابحث بالاسم أو الهاتف أو البريد" className="ps-9" aria-label="بحث" />
        </div>
        {tags.length > 0 && (
          <Select name="tag" aria-label="الوسم" defaultValue={tagId} placeholder="كل الوسوم" options={tags.map((t) => ({ value: t.id, label: t.name }))} className="w-auto!" />
        )}
        <button type="submit" className={btn("secondary")}>بحث</button>
        {filtered && <Link href="/app/clients" className={btn("ghost", "sm")}>مسح</Link>}
      </form>

      {clients.length === 0 ? (
        <div className="rounded-m border border-line bg-surface">
          {filtered ? (
            <EmptyState icon={Search} title="لا نتائج مطابقة" description="لا يوجد عميل يطابق البحث أو الوسم المختار." action={<Link href="/app/clients" className={btn("secondary")}>عرض كل العملاء</Link>} />
          ) : (
            <EmptyState icon={Users} title="لا عملاء بعد" description={agent ? "يظهر العميل هنا عند إسناد أول طلب له إليك." : "أضف أول عميل، أو سيُنشأ تلقائياً مع كل طلب جديد."} action={newBtn} />
          )}
        </div>
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <Th>العميل</Th>
                <Th>الهاتف</Th>
                <Th>الوسوم</Th>
                <Th>الطلبات</Th>
                <Th>آخر نشاط</Th>
                <Th>أُضيف في</Th>
                <Th><span className="sr-only">تواصل</span></Th>
              </tr>
            </thead>
            <tbody>
              {clients.map((c) => (
                <tr key={c.id} className="group relative transition-colors hover:bg-paper/70">
                  <Td>
                    <Link href={`/app/clients/${c.id}`} className="flex items-center gap-3 after:absolute after:inset-0">
                      <Avatar name={c.name} />
                      <span className="font-medium text-ink group-hover:text-petrol">{c.name}</span>
                    </Link>
                  </Td>
                  <Td><Num className="text-slate">{fmtPhone(c.phone)}</Num></Td>
                  <Td>
                    <div className="flex flex-wrap gap-1">
                      {c.tags.length ? c.tags.map((t) => <TagChip key={t.id} tag={t} />) : <span className="text-caption text-slate/70">لا وسوم</span>}
                    </div>
                  </Td>
                  <Td><Num className="text-ink">{c._count.leads}</Num></Td>
                  <Td className="text-caption text-slate">{c.activities[0] ? ago(c.activities[0].createdAt) : "لا نشاط"}</Td>
                  <Td className="text-caption text-slate"><Num>{fmtDate(c.createdAt)}</Num></Td>
                  <Td className="w-0">{isCrm(user.role) && <WhatsAppButton phone={c.phone} clientName={c.name} templates={templates} size="sm" label="" />}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
          {pages > 1 && (
            <nav className="mt-4 flex items-center justify-between text-caption text-slate" aria-label="الصفحات">
              <span>
                صفحة <Num>{page}</Num> من <Num>{pages}</Num> · <Num>{total}</Num> عميل
              </span>
              <span className="flex gap-2">
                <Link href={href(page - 1)} aria-disabled={page <= 1} className={cx(btn("secondary", "sm"), page <= 1 && "pointer-events-none opacity-50")}>
                  <ChevronRight className="size-4" /> السابق
                </Link>
                <Link href={href(page + 1)} aria-disabled={page >= pages} className={cx(btn("secondary", "sm"), page >= pages && "pointer-events-none opacity-50")}>
                  التالي <ChevronLeft className="size-4" />
                </Link>
              </span>
            </nav>
          )}
        </>
      )}
    </>
  );
}
