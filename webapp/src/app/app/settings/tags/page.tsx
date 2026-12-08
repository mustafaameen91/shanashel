import Link from "next/link";
import { Tags, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, MANAGERS } from "@/lib/session";
import { ConfirmButton } from "@/components/client";
import { Card, EmptyState, Num, Table, Td, Th } from "@/components/ui";
import { TagChip } from "@/components/crm/TagChips";
import { deleteTag } from "./actions";
import { EditTagDialog, NewTagForm } from "./tag-forms";

export default async function TagsSettingsPage() {
  const user = await requireAgency(MANAGERS);
  const tags = await prisma.tag.findMany({
    where: { agencyId: user.agencyId },
    orderBy: { name: "asc" },
    include: { _count: { select: { clients: true } } },
  });
  return (
    <div className="space-y-6">
      <Card title="وسم جديد">
        <p className="mb-4 text-caption text-slate">الوسوم تصنّف العملاء (مستثمر، عميل مميز، يبحث عن إيجار) وتُستخدم في فلترة قائمة العملاء وخط المبيعات.</p>
        <NewTagForm />
      </Card>
      {tags.length === 0 ? (
        <Card>
          <EmptyState icon={Tags} title="لا وسوم بعد" description="أضف أول وسم من الأعلى، أو أنشئه مباشرة من صفحة أي عميل." />
        </Card>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>الوسم</Th>
              <Th>العملاء</Th>
              <Th><span className="sr-only">إجراءات</span></Th>
            </tr>
          </thead>
          <tbody>
            {tags.map((t) => (
              <tr key={t.id}>
                <Td><TagChip tag={t} /></Td>
                <Td>
                  {t._count.clients ? (
                    <Link href={`/app/clients?tag=${t.id}`} className="text-ink hover:text-petrol"><Num>{t._count.clients}</Num> عميل</Link>
                  ) : (
                    <span className="text-caption text-slate">غير مستخدم</span>
                  )}
                </Td>
                <Td className="w-0">
                  <span className="flex items-center gap-1">
                    <EditTagDialog tag={{ id: t.id, name: t.name, color: t.color }} />
                    <ConfirmButton action={deleteTag} fields={{ tagId: t.id }} variant="ghost" confirm={t._count.clients ? `سيُزال الوسم «${t.name}» من ${t._count.clients} عميل. متابعة الحذف؟` : `حذف الوسم «${t.name}»؟`}>
                      <Trash2 className="size-3.5" /> حذف
                    </ConfirmButton>
                  </span>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
