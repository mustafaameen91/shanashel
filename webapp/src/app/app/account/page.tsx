import { requireAgency } from "@/lib/session";
import { ago, fmtDate, fmtPhone } from "@/lib/format";
import { employmentLabel, roleLabel } from "@/lib/labels";
import { Avatar, Badge, Card, Num, PageHeader } from "@/components/ui";
import { NameForm, PhoneForm } from "./AccountForms";

export default async function AccountPage() {
  const user = await requireAgency();
  return (
    <>
      <PageHeader title="حسابي" description="بياناتك الشخصية ورقم الهاتف الذي تدخل به." />
      <div className="max-w-3xl space-y-6">
        <Card>
          <div className="flex flex-wrap items-center gap-4">
            <Avatar name={user.name} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="font-display text-title font-semibold text-ink">{user.name}</p>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-caption text-slate">
                <Badge tone="petrol">{roleLabel[user.role]}</Badge>
                <span>{user.agency.nameAr}</span> · <span>{employmentLabel[user.employmentType]}</span>
              </p>
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-caption">
              <dt className="text-slate">الهاتف</dt><dd><Num className="text-ink">{fmtPhone(user.phone)}</Num></dd>
              <dt className="text-slate">آخر دخول</dt><dd className="text-ink">{user.lastLoginAt ? ago(user.lastLoginAt) : "-"}</dd>
              <dt className="text-slate">عضو منذ</dt><dd><bdi className="text-ink">{fmtDate(user.createdAt)}</bdi></dd>
            </dl>
          </div>
        </Card>
        <Card title="الاسم">
          <NameForm name={user.name} />
        </Card>
        <Card title="تغيير رقم الهاتف">
          <p className="mb-4 text-caption text-slate">نرسل رمز تحقق إلى الرقم الجديد قبل اعتماده. بعد التأكيد تدخل بالرقم الجديد فقط.</p>
          <PhoneForm />
        </Card>
      </div>
    </>
  );
}
