import { Shell, type NavGroup } from "@/components/shell/Shell";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { signOut } from "../login/actions";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireAdmin();
  const [agencies, listings, verifications, tickets] = await Promise.all([
    prisma.agency.count({ where: { status: "UNDER_REVIEW" } }),
    prisma.listing.count({ where: { reviewState: "PENDING" } }),
    prisma.verification.count({ where: { status: "PENDING" } }),
    prisma.supportTicket.count({ where: { status: "OPEN" } }),
  ]);

  const groups: NavGroup[] = [
    { items: [{ href: "/admin", label: "الرئيسية", icon: "LayoutDashboard", exact: true }] },
    {
      label: "الإشراف",
      items: [
        { href: "/admin/agencies", label: "الشركات", icon: "Building", badge: agencies },
        { href: "/admin/listings", label: "مراجعة الإعلانات", icon: "FileCheck2", badge: listings },
        { href: "/admin/verifications", label: "التوثيق الميداني", icon: "MapPinCheck", badge: verifications },
        { href: "/admin/tickets", label: "البلاغات والدعم", icon: "LifeBuoy", badge: tickets },
      ],
    },
    {
      label: "المنصة",
      items: [
        { href: "/admin/users", label: "المستخدمون", icon: "Users" },
        { href: "/admin/taxonomy", label: "الأنواع والمناطق", icon: "Tags" },
        { href: "/admin/cms", label: "المحتوى", icon: "Megaphone" },
        { href: "/admin/reports", label: "تقارير المنصة", icon: "BarChart3" },
        { href: "/admin/inventory", label: "مخزون المشاريع", icon: "Package" },
        { href: "/admin/audit", label: "سجل العمليات", icon: "History" },
      ],
    },
  ];

  return (
    <Shell groups={groups} user={{ name: user.name, role: "مشرف المنصة" }} workspace={{ name: "إدارة شناشيل", tag: "لوحة المنصة" }} search={{ action: "/admin/users", placeholder: "ابحث عن مستخدم بالاسم أو الهاتف" }} signOut={signOut}>
      {children}
    </Shell>
  );
}
