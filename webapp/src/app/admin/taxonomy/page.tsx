import { ChevronDown, ChevronUp, MapPin, Sparkles, Tags } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { Badge, Card, EmptyState, Input, Num, PageHeader, btn, cx } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/client";
import { addItem, moveItem, renameItem, toggleItem } from "./actions";

type Item = { id: string; name: string; nameEn: string | null; icon?: string | null; isActive: boolean; usage: number };
type Kind = "type" | "district" | "feature";

export default async function TaxonomyPage() {
  await requireAdmin();
  const [types, districts, typeUse, districtUse, features] = await Promise.all([
    prisma.propertyType.findMany({ orderBy: [{ sortOrder: "asc" }, { labelAr: "asc" }] }),
    prisma.district.findMany({ orderBy: [{ sortOrder: "asc" }, { nameAr: "asc" }] }),
    prisma.listing.groupBy({ by: ["propertyTypeAr"], _count: true }),
    prisma.listing.groupBy({ by: ["districtAr"], _count: true }),
    prisma.feature.findMany({ orderBy: [{ sortOrder: "asc" }, { labelAr: "asc" }], include: { _count: { select: { listings: true } } } }),
  ]);

  return (
    <>
      <PageHeader title="الأنواع والمناطق والمزايا" description="القوائم التي تختار منها الشركات عند إضافة إعلان، وبها يبحث المستخدمون في السوق. الترتيب هنا هو ترتيب الظهور. مفتاح الأيقونة اسم أيقونة Lucide بالإنجليزية مثل Car أو Wifi." />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Panel
          kind="type"
          title="أنواع العقار"
          icon={Tags}
          placeholder="مثال: بيت تراثي"
          items={types.map((t) => ({ id: t.id, name: t.labelAr, nameEn: t.labelEn, icon: t.icon, isActive: t.isActive, usage: typeUse.find((u) => u.propertyTypeAr === t.labelAr)?._count ?? 0 }))}
        />
        <Panel
          kind="district"
          title="المناطق"
          icon={MapPin}
          placeholder="مثال: الأعظمية"
          items={districts.map((d) => ({ id: d.id, name: d.nameAr, nameEn: d.nameEn, isActive: d.isActive, usage: districtUse.find((u) => u.districtAr === d.nameAr)?._count ?? 0 }))}
        />
        <Panel
          kind="feature"
          title="المزايا"
          icon={Sparkles}
          placeholder="مثال: موقف سيارات"
          items={features.map((f) => ({ id: f.id, name: f.labelAr, nameEn: f.labelEn, icon: f.icon, isActive: f.isActive, usage: f._count.listings }))}
        />
      </div>
    </>
  );
}

function Panel({ kind, title, icon, placeholder, items }: { kind: Kind; title: string; icon: typeof Tags; placeholder: string; items: Item[] }) {
  return (
    <Card title={<>{title} <Num className="ms-1 text-caption font-normal text-slate">({items.length})</Num></>} bodyClassName="p-0!">
      <ActionForm action={addItem} resetOnSuccess className="border-b border-line p-4">
        <input type="hidden" name="kind" value={kind} />
        <div className="flex flex-wrap gap-2">
          <Input name="name" required minLength={2} maxLength={60} placeholder={placeholder} aria-label={`إضافة إلى ${title}`} className="min-w-40 flex-1" />
          <Input name="nameEn" maxLength={60} dir="ltr" placeholder="English" aria-label="الاسم بالإنجليزية" className="w-32" />
          {kind !== "district" && <Input name="icon" maxLength={40} dir="ltr" placeholder="Icon" aria-label="مفتاح الأيقونة" className="w-24" />}
          <SubmitButton variant="secondary">إضافة</SubmitButton>
        </div>
      </ActionForm>

      {items.length === 0 ? (
        <EmptyState icon={icon} title="القائمة فارغة" description="أضف أول عنصر من الحقل أعلاه." />
      ) : (
        <ul className="divide-y divide-line">
          {items.map((it, i) => (
            <li key={it.id} className={cx("flex items-center gap-2 px-4 py-2", !it.isActive && "bg-paper/60")}>
              <div className="flex flex-col">
                <form action={moveItem}>
                  <input type="hidden" name="kind" value={kind} />
                  <input type="hidden" name="id" value={it.id} />
                  <input type="hidden" name="dir" value="up" />
                  <button disabled={i === 0} className={cx(btn("ghost", "sm"), "px-1 py-0")} aria-label={`نقل ${it.name} للأعلى`}>
                    <ChevronUp className="size-4" />
                  </button>
                </form>
                <form action={moveItem}>
                  <input type="hidden" name="kind" value={kind} />
                  <input type="hidden" name="id" value={it.id} />
                  <input type="hidden" name="dir" value="down" />
                  <button disabled={i === items.length - 1} className={cx(btn("ghost", "sm"), "px-1 py-0")} aria-label={`نقل ${it.name} للأسفل`}>
                    <ChevronDown className="size-4" />
                  </button>
                </form>
              </div>

              <ActionForm action={renameItem} className="group flex min-w-0 flex-1 items-center gap-2">
                <input type="hidden" name="kind" value={kind} />
                <input type="hidden" name="id" value={it.id} />
                <Input
                  name="name"
                  defaultValue={it.name}
                  required
                  minLength={2}
                  maxLength={60}
                  aria-label={`اسم ${it.name}`}
                  className={cx("min-w-0 flex-1 border-transparent bg-transparent hover:border-line", !it.isActive && "text-slate")}
                />
                <Input name="nameEn" defaultValue={it.nameEn ?? ""} maxLength={60} dir="ltr" placeholder="English" aria-label={`الاسم الإنجليزي لـ ${it.name}`} className="w-28 border-transparent bg-transparent text-caption hover:border-line" />
                {kind !== "district" && (
                  <Input name="icon" defaultValue={it.icon ?? ""} maxLength={40} dir="ltr" placeholder="Icon" aria-label={`أيقونة ${it.name}`} className="w-20 border-transparent bg-transparent text-caption hover:border-line" />
                )}
                <SubmitButton variant="secondary" size="sm" className="opacity-0 transition-opacity group-focus-within:opacity-100">حفظ</SubmitButton>
              </ActionForm>

              <span className="w-20 shrink-0 text-center text-caption text-slate">
                <Num>{it.usage}</Num> إعلان
              </span>
              {!it.isActive && <Badge>معطّل</Badge>}
              <form action={toggleItem}>
                <input type="hidden" name="kind" value={kind} />
                <input type="hidden" name="id" value={it.id} />
                <SubmitButton variant={it.isActive ? "ghost" : "secondary"} size="sm">
                  {it.isActive ? "تعطيل" : "تفعيل"}
                </SubmitButton>
              </form>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
