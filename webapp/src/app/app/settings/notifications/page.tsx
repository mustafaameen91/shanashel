import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireAgency, MANAGERS } from "@/lib/session";
import { Card, Num } from "@/components/ui";
import { PushToggle } from "./PushToggle";

export default async function NotificationSettingsPage() {
  const user = await requireAgency(MANAGERS);
  const devices = await prisma.pushSubscription.count({ where: { userId: user.id } });
  return (
    <div className="max-w-3xl space-y-6">
      <Card title="إشعارات هذا الجهاز">
        <p className="mb-5 text-body text-slate">
          استقبل إشعارات فورية على هذا الجهاز عند إسناد طلب إليك، أو طلب تحويل صفقة، أو وصول مسودة بيع، حتى والتطبيق مغلق.
        </p>
        <PushToggle />
        <p className="mt-5 border-t border-line pt-4 text-caption text-slate">
          الإعداد خاص بهذا الجهاز والمتصفح فقط. فعّله على كل جهاز تريد استقبال الإشعارات عليه. أجهزتك المفعّلة حالياً: <Num>{devices}</Num>.
        </p>
      </Card>
      <Card title="على الآيفون والآيباد">
        <ol className="list-inside list-decimal space-y-2 text-body text-ink">
          <li>ثبّت التطبيق: Safari، ثم زر المشاركة، ثم «إضافة إلى الشاشة الرئيسية».</li>
          <li>افتح شناشيل من الأيقونة على الشاشة الرئيسية، وليس من Safari.</li>
          <li>ارجع إلى هذه الصفحة واضغط «تفعيل الإشعارات» ثم «سماح».</li>
        </ol>
      </Card>
      <p className="text-caption text-slate">
        كل موظف يستطيع تفعيل الإشعارات لنفسه من صفحة <Link href="/app/notifications" className="text-petrol underline">الإشعارات</Link>.
      </p>
    </div>
  );
}
