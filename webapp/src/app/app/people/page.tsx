import Link from "next/link";
import { KeyRound, Search, Users } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAgency, FINANCE } from "@/lib/session";
import { ago, fmtPhone } from "@/lib/format";
import { employmentLabel, roleLabel } from "@/lib/labels";
import { Avatar, Badge, Card, EmptyState, Num, PageHeader, Table, Td, Th, btn, cx, inputClass } from "@/components/ui";
import { Chips, qs } from "../reports/_ui";
import { PersonDialog } from "./PersonDialog";

const FILTERS = { all: "الكل", login: "يسجّل الدخول", nologin: "دون دخول", inactive: "موقوفون" } as const;
type Filter = keyof typeof FILTERS;

export default async function PeoplePage({ searchParams }: PageProps<"/app/people">) {
  const user = await requireAgency(FINANCE);
  const sp = await searchParams;
  const filter: Filter = typeof sp.f === "string" && sp.f in FILTERS ? (sp.f as Filter) : "all";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";

  const where: Prisma.UserWhereInput = {
    agencyId: user.agencyId,
    ...(filter === "login" ? { canLogin: true, isActive: true } : filter === "nologin" ? { canLogin: false } : filter === "inactive" ? { isActive: false } : {}),
    ...(q ? { OR: [{ name: { contains: q } }, { phone: { contains: q.replace(/^0/, "") } }] } : {}),
  };
  const [people, total] = await Promise.all([
    prisma.user.findMany({ where, orderBy: [{ isActive: "desc" }, { name: "asc" }], take: 500 }),
    prisma.user.count({ where: { agencyId: user.agencyId } }),
  ]);

  return (
    <>
      <PageHeader
        title="الأشخاص"
        description={<>فريق {user.agency.nameAr} والمستفيدون من العمولات (الشركاء والمُحيلون) في قائمة واحدة.</>}
        actions={<PersonDialog actorRole={user.role} />}
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Chips active={filter} items={(Object.keys(FILTERS) as Filter[]).map((k) => ({ key: k, label: FILTERS[k], href: `/app/people?${qs({ f: k === "all" ? undefined : k, q })}` }))} />
        <form action="/app/people" className="relative w-full sm:w-72">
          {filter !== "all" && <input type="hidden" name="f" value={filter} />}
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate" />
          <input name="q" defaultValue={q} placeholder="ابحث بالاسم أو الهاتف" className={cx(inputClass, "ps-9")} aria-label="بحث" />
        </form>
      </div>

      {people.length === 0 ? (
        <Card>
          {total <= 1 && !q && filter === "all" ? (
            <EmptyState icon={Users} title="أنت وحدك هنا حالياً" description="أضف الوكلاء والمحاسب ليبدأوا العمل، والشركاء والمُحيلين ليظهروا في توزيع العمولة." action={<PersonDialog actorRole={user.role} />} />
          ) : (
            <EmptyState icon={Search} title="لا نتائج" description="لا يوجد أشخاص يطابقون البحث أو التصفية." action={<Link href="/app/people" className={btn("secondary")}>عرض الكل</Link>} />
          )}
        </Card>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>الشخص</Th>
              <Th>الدور</Th>
              <Th>التوظيف</Th>
              <Th>الهاتف</Th>
              <Th>الدخول</Th>
              <Th>آخر دخول</Th>
              <Th>الحالة</Th>
            </tr>
          </thead>
          <tbody>
            {people.map((p) => {
              return (
                <tr key={p.id} className={cx(!p.isActive && "text-slate")}>
                  <Td>
                    <Link href={`/app/people/${p.id}`} className={cx("flex items-center gap-3 hover:text-petrol", !p.isActive && "opacity-60")}>
                      <Avatar name={p.name} />
                      <span>
                        <span className="block font-medium text-ink">{p.name}</span>
                        {p.id === user.id && <span className="text-micro text-slate">حسابك</span>}
                      </span>
                    </Link>
                  </Td>
                  <Td className="text-caption text-ink">{roleLabel[p.role]}</Td>
                  <Td className="text-caption text-slate">{employmentLabel[p.employmentType]}</Td>
                  <Td><Num className="text-ink">{fmtPhone(p.phone)}</Num></Td>
                  <Td>
                    {p.canLogin ? (
                      <span className="inline-flex items-center gap-1 text-caption text-petrol" title="يسجّل الدخول برقم هاتفه"><KeyRound className="size-4" /> نعم</span>
                    ) : (
                      <span className="text-caption text-slate">لا</span>
                    )}
                  </Td>
                  <Td className="text-caption text-slate">{p.canLogin ? (p.lastLoginAt ? ago(p.lastLoginAt) : "لم يدخل بعد") : "-"}</Td>
                  <Td>{p.isActive ? <Badge tone="gain">فعّال</Badge> : <Badge>موقوف</Badge>}</Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </>
  );
}
