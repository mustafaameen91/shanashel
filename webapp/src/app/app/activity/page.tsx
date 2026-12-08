import Link from "next/link";
import type { ActivityType, Prisma } from "@prisma/client";
import { ChevronLeft, ChevronRight, History, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, MANAGERS } from "@/lib/session";
import { fmtDateTime } from "@/lib/format";
import { ConfirmButton } from "@/components/client";
import { Card, EmptyState, Input, Num, PageHeader, Select, Table, Td, Th, btn, cx } from "@/components/ui";
import { activityMeta } from "../leads/_lib/ui";
import { deleteActivity } from "../followups/actions";

const PAGE = 50;
const PROTECTED: ActivityType[] = ["SYSTEM", "STAGE_CHANGE", "ASSIGNMENT"];
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const day = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");

export default async function ActivityLogPage({ searchParams }: PageProps<"/app/activity">) {
  const user = await requireAgency(MANAGERS);
  const sp = await searchParams;
  const userId = str(sp.user);
  const type = (Object.keys(activityMeta) as ActivityType[]).includes(sp.type as ActivityType) ? (sp.type as ActivityType) : null;
  const from = day(str(sp.from));
  const to = day(str(sp.to));
  const page = Math.max(1, Number(str(sp.page)) || 1);

  const where: Prisma.ActivityWhereInput = {
    agencyId: user.agencyId,
    ...(userId ? { authorId: userId } : {}),
    ...(type ? { type } : {}),
    ...(from || to ? { createdAt: { ...(from ? { gte: new Date(`${from}T00:00:00`) } : {}), ...(to ? { lte: new Date(`${to}T23:59:59.999`) } : {}) } } : {}),
  };
  const [items, total, team] = await Promise.all([
    prisma.activity.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: {
        author: { select: { name: true } },
        client: { select: { id: true, name: true } },
        lead: { select: { id: true, client: { select: { name: true } } } },
      },
    }),
    prisma.activity.count({ where }),
    prisma.user.findMany({ where: { agencyId: user.agencyId, role: { in: ["AGENCY_OWNER", "MANAGER", "ACCOUNTANT", "AGENT", "RENTAL_AGENT"] } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const filtered = !!(userId || type || from || to);
  const href = (p: number) =>
    `/app/activity?${new URLSearchParams({ ...(userId ? { user: userId } : {}), ...(type ? { type } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;

  return (
    <>
      <PageHeader title="سجل النشاط" description="كل ما سجّله الفريق على الطلبات والعملاء، مع تغييرات المراحل والإسناد." />

      <form action="/app/activity" className="mb-5 flex flex-wrap items-end gap-2">
        <Select name="user" aria-label="الموظف" defaultValue={userId} placeholder="كل الموظفين" options={team.map((u) => ({ value: u.id, label: u.name }))} className="w-auto!" />
        <Select name="type" aria-label="نوع النشاط" defaultValue={type ?? ""} placeholder="كل الأنواع" options={Object.entries(activityMeta).map(([value, m]) => ({ value, label: m.label }))} className="w-auto!" />
        <label className="flex items-center gap-2 text-caption text-slate">
          من <Input type="date" name="from" defaultValue={from} dir="ltr" className="w-auto!" />
        </label>
        <label className="flex items-center gap-2 text-caption text-slate">
          إلى <Input type="date" name="to" defaultValue={to} dir="ltr" className="w-auto!" />
        </label>
        <button type="submit" className={btn("secondary")}>تصفية</button>
        {filtered && <Link href="/app/activity" className={btn("ghost", "sm")}>مسح</Link>}
      </form>

      {items.length === 0 ? (
        <Card>
          <EmptyState icon={History} title={filtered ? "لا نشاطات مطابقة" : "لا نشاطات بعد"} description={filtered ? "جرّب نطاقاً زمنياً أوسع أو أزل أحد الفلاتر." : "يبدأ السجل مع أول مكالمة أو ملاحظة يسجّلها الفريق."} />
        </Card>
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <Th>الوقت</Th>
                <Th>الموظف</Th>
                <Th>النوع</Th>
                <Th>العميل</Th>
                <Th>التفاصيل</Th>
                <Th><span className="sr-only">حذف</span></Th>
              </tr>
            </thead>
            <tbody>
              {items.map((a) => {
                const Icon = activityMeta[a.type].icon;
                const name = a.client?.name ?? a.lead?.client.name;
                const target = a.leadId ? `/app/leads/${a.leadId}` : a.clientId ? `/app/clients/${a.clientId}` : null;
                return (
                  <tr key={a.id}>
                    <Td className="text-caption text-slate"><Num>{fmtDateTime(a.createdAt)}</Num></Td>
                    <Td className="text-ink">{a.author?.name ?? <span className="text-slate">النظام</span>}</Td>
                    <Td>
                      <span className="inline-flex items-center gap-1.5 text-caption text-slate">
                        <Icon className="size-4" strokeWidth={1.75} /> {activityMeta[a.type].label}
                      </span>
                    </Td>
                    <Td>{target && name ? <Link href={target} className="text-ink hover:text-petrol">{name}</Link> : <span className="text-slate">—</span>}</Td>
                    <Td className="max-w-[420px] whitespace-normal">
                      <p className={cx("line-clamp-2", PROTECTED.includes(a.type) ? "text-caption text-slate" : "text-body text-ink")}>{a.body}</p>
                    </Td>
                    <Td className="w-0">
                      {!PROTECTED.includes(a.type) && (
                        <ConfirmButton action={deleteActivity} fields={{ activityId: a.id }} confirm="حذف هذا النشاط نهائياً؟" variant="ghost">
                          <Trash2 className="size-3.5" />
                          <span className="sr-only">حذف</span>
                        </ConfirmButton>
                      )}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
          <nav className="mt-4 flex items-center justify-between text-caption text-slate" aria-label="الصفحات">
            <span>
              <Num>{total}</Num> نشاط · صفحة <Num>{page}</Num> من <Num>{pages}</Num>
            </span>
            {pages > 1 && (
              <span className="flex gap-2">
                <Link href={href(page - 1)} aria-disabled={page <= 1} className={cx(btn("secondary", "sm"), page <= 1 && "pointer-events-none opacity-50")}>
                  <ChevronRight className="size-4" /> الأحدث
                </Link>
                <Link href={href(page + 1)} aria-disabled={page >= pages} className={cx(btn("secondary", "sm"), page >= pages && "pointer-events-none opacity-50")}>
                  الأقدم <ChevronLeft className="size-4" />
                </Link>
              </span>
            )}
          </nav>
        </>
      )}
    </>
  );
}
