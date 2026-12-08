import Link from "next/link";
import { Search, Users } from "lucide-react";
import type { Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { ago, fmtPhone } from "@/lib/format";
import { roleLabel } from "@/lib/labels";
import { Avatar, Badge, EmptyState, Input, Num, PageHeader, Table, Tabs, Td, Th, btn } from "@/components/ui";
import { ConfirmButton } from "@/components/client";
import { setUserActive } from "./actions";

const TABS: { key: string; label: string; roles?: Role[] }[] = [
  { key: "all", label: "الكل" },
  { key: "seekers", label: "مستخدمو السوق", roles: ["SEEKER"] },
  { key: "agency", label: "موظفو الشركات", roles: ["AGENCY_OWNER", "MANAGER", "ACCOUNTANT", "AGENT"] },
  { key: "admins", label: "مشرفو المنصة", roles: ["ADMIN"] },
];

export default async function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.tab) ?? TABS[0];
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  // Phones are stored as +9647…; a local "0770…" search should still match.
  const qPhone = q.replace(/[\s-]/g, "").replace(/^0/, "");

  const search: Prisma.UserWhereInput = q ? { OR: [{ name: { contains: q } }, ...(qPhone ? [{ phone: { contains: qPhone } }] : [])] } : {};
  const [groups, users] = await Promise.all([
    prisma.user.groupBy({ by: ["role"], where: search, _count: true }),
    prisma.user.findMany({
      where: { ...search, ...(tab.roles ? { role: { in: tab.roles } } : {}) },
      orderBy: [{ lastLoginAt: "desc" }, { createdAt: "desc" }],
      take: 200,
      include: { agency: { select: { id: true, nameAr: true } } },
    }),
  ]);
  const count = (roles?: Role[]) => groups.filter((g) => !roles || roles.includes(g.role)).reduce((n, g) => n + g._count, 0);
  const href = (key: string) => `/admin/users?tab=${key}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <>
      <PageHeader title="المستخدمون" description="كل الحسابات على المنصة: الباحثون عن عقار وموظفو الشركات والمشرفون." />

      <form className="mb-4 flex max-w-md gap-2" role="search">
        <input type="hidden" name="tab" value={tab.key} />
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate" />
          <Input name="q" defaultValue={q} placeholder="ابحث بالاسم أو رقم الهاتف" className="ps-9" aria-label="بحث" />
        </div>
        <button className={btn("secondary")}>بحث</button>
        {q && <Link href={`/admin/users?tab=${tab.key}`} className={btn("ghost")}>مسح</Link>}
      </form>

      <Tabs active={tab.key} items={TABS.map((t) => ({ key: t.key, label: t.label, href: href(t.key), count: count(t.roles) }))} />

      {users.length === 0 ? (
        <div className="rounded-m border border-line bg-surface">
          <EmptyState
            icon={Users}
            title={q ? `لا نتائج لـ "${q}"` : "لا يوجد مستخدمون في هذه الفئة"}
            description={q ? "جرّب جزءاً من الاسم أو آخر أرقام الهاتف." : undefined}
            action={q ? <Link href="/admin/users" className={btn("secondary", "sm")}>عرض كل المستخدمين</Link> : undefined}
          />
        </div>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>الاسم</Th>
              <Th>الهاتف</Th>
              <Th>الدور</Th>
              <Th>الشركة</Th>
              <Th>آخر دخول</Th>
              <Th>الحالة</Th>
              <Th className="w-28"><span className="sr-only">إجراء</span></Th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className={u.isActive ? undefined : "bg-paper/60"}>
                <Td>
                  <span className="flex items-center gap-2.5">
                    <Avatar name={u.name} size="sm" />
                    <span className="font-medium text-ink">{u.name}</span>
                    {u.id === admin.id && <Badge tone="petrol">أنت</Badge>}
                  </span>
                </Td>
                <Td><Num>{fmtPhone(u.phone)}</Num></Td>
                <Td className="text-caption">{roleLabel[u.role]}</Td>
                <Td className="text-caption">
                  {u.agency ? <Link href={`/admin/agencies/${u.agency.id}`} className="text-petrol hover:underline">{u.agency.nameAr}</Link> : <span className="text-slate">—</span>}
                </Td>
                <Td className="text-caption text-slate">{u.lastLoginAt ? ago(u.lastLoginAt) : "لم يدخل بعد"}</Td>
                <Td>{u.isActive ? <Badge tone="gain">فعّال</Badge> : <Badge tone="flag">معطّل</Badge>}</Td>
                <Td className="text-end">
                  {u.id !== admin.id &&
                    (u.isActive ? (
                      <ConfirmButton action={setUserActive} fields={{ id: u.id, active: "0" }} confirm={`تعطيل حساب ${u.name}؟ سيُسجَّل خروجه فوراً ولن يتمكن من الدخول.`}>
                        تعطيل
                      </ConfirmButton>
                    ) : (
                      <ConfirmButton action={setUserActive} fields={{ id: u.id, active: "1" }} variant="secondary" confirm={`إعادة تفعيل حساب ${u.name}؟`}>
                        تفعيل
                      </ConfirmButton>
                    ))}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
