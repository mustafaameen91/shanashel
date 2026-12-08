import { MessageCircle, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, MANAGERS } from "@/lib/session";
import { ConfirmButton } from "@/components/client";
import { Card, EmptyState } from "@/components/ui";
import { deleteTemplate } from "./actions";
import { Bubble, TemplateDialog } from "./template-editor";

export default async function WhatsappSettingsPage() {
  const user = await requireAgency(MANAGERS);
  const templates = await prisma.whatsappTemplate.findMany({ where: { agencyId: user.agencyId }, orderBy: [{ sort: "asc" }, { name: "asc" }] });
  return (
    <Card
      title="قوالب رسائل واتساب"
      actions={templates.length > 0 ? <TemplateDialog /> : undefined}
    >
      <p className="mb-5 text-caption text-slate">رسائل جاهزة يختارها الفريق من زر واتساب في صفحة الطلب والعميل، فتُفتح المحادثة والنص مكتوب باسم العميل.</p>
      {templates.length === 0 ? (
        <EmptyState icon={MessageCircle} title="لا قوالب بعد" description="أضف رسالة ترحيب أو تأكيد موعد معاينة ليستخدمها الفريق بضغطة واحدة." action={<TemplateDialog />} />
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {templates.map((t) => (
            <li key={t.id} className="rounded-m border border-line p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="font-display font-semibold text-ink">{t.name}</p>
                <span className="flex items-center gap-1">
                  <TemplateDialog tpl={{ id: t.id, name: t.name, body: t.body, sort: t.sort }} />
                  <ConfirmButton action={deleteTemplate} fields={{ templateId: t.id }} variant="ghost" confirm={`حذف القالب «${t.name}»؟`}>
                    <Trash2 className="size-3.5" /> حذف
                  </ConfirmButton>
                </span>
              </div>
              <Bubble body={t.body} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
