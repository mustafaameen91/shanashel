import { Shell, type NavGroup } from "@/components/shell/Shell";
import { prisma } from "@/lib/db";
import { requireAgency, isFinance, isCrm, isManager, isAgent, allowedTracks } from "@/lib/session";
import { roleLabel } from "@/lib/labels";
import { signOut } from "../login/actions";

export default async function AgencyLayout({ children }: LayoutProps<"/app">) {
  const user = await requireAgency();
  const a = user.agencyId;
  const agentScope = isAgent(user.role) ? { agentId: user.id } : {};

  const [overdueLeads, newViewings, draftSales, overdueFollowups, pendingTransfers] = await Promise.all([
    prisma.lead.count({
      where: { agencyId: a, ...agentScope, respondedAt: null, closedAt: null, slaDueAt: { lt: new Date() } },
    }),
    prisma.viewing.count({ where: { agencyId: a, ...agentScope, status: "REQUESTED" } }),
    isFinance(user.role) ? prisma.sale.count({ where: { agencyId: a, status: "DRAFT" } }) : 0,
    prisma.activity.count({ where: { agencyId: a, ...(isAgent(user.role) ? { authorId: user.id } : {}), isDone: false, dueAt: { lt: new Date() } } }),
    isManager(user.role) ? prisma.dealTransfer.count({ where: { agencyId: a, status: "PENDING" } }) : 0,
  ]);

  const groups: NavGroup[] = [
    { items: [{ href: "/app", label: "الرئيسية", icon: "LayoutDashboard", exact: true }] },
  ];
  const manager = isManager(user.role);
  const tracks = allowedTracks(user.role);
  if (isCrm(user.role)) {
    groups.push({
      label: "إدارة العملاء",
      items: [
        { href: "/app/leads", label: "الطلبات الواردة", icon: "Inbox", badge: overdueLeads },
        ...(tracks.includes("SALE") ? [{ href: "/app/pipeline/sale", label: "خط البيع", icon: "Columns3" as const }] : []),
        ...(tracks.includes("RENT") ? [{ href: "/app/pipeline/rent", label: "خط الإيجار", icon: "KeyRound" as const }] : []),
        { href: "/app/followups", label: "المتابعات", icon: "ListChecks", badge: overdueFollowups },
        { href: "/app/clients", label: "العملاء", icon: "Users" },
        { href: "/app/viewings", label: "المعاينات", icon: "CalendarClock", badge: newViewings },
        ...(manager ? [{ href: "/app/transfers", label: "طلبات التحويل", icon: "ArrowLeftRight" as const, badge: pendingTransfers }] : []),
        ...(manager ? [{ href: "/app/activity", label: "سجل النشاط", icon: "History" as const }] : []),
      ],
    });
    groups.push({ label: "منصة شناشيل", items: [{ href: "/app/listings", label: "الإعلانات", icon: "Building2" }] });
  } else {
    groups.push({ label: "إدارة العملاء", items: [{ href: "/app/clients", label: "العملاء", icon: "Users" }] });
  }
  if (isFinance(user.role)) {
    groups.push({
      label: "المالية",
      items: [
        { href: "/app/sales", label: "المبيعات والعمولات", icon: "HandCoins", badge: draftSales },
        { href: "/app/cash", label: "الصندوق", icon: "Wallet", exact: true },
        { href: "/app/cash/expenses", label: "المصروفات", icon: "ArrowUpFromLine" },
        { href: "/app/cash/incomes", label: "الإيرادات الأخرى", icon: "ArrowDownToLine" },
        { href: "/app/developers", label: "المطوّرون", icon: "Building" },
        { href: "/app/projects", label: "المشاريع والوحدات", icon: "Landmark" },
        { href: "/app/fx-rates", label: "أسعار الصرف", icon: "Coins" },
        { href: "/app/targets", label: "الأهداف الشهرية", icon: "Target" },
      ],
    });
  }
  if (!isAgent(user.role)) {
    groups.push({
      label: "التقارير",
      items: [
        { href: "/app/analytics", label: "التحليلات", icon: "ChartColumn" },
        ...(manager ? [{ href: "/app/reports/team", label: "أداء الفريق", icon: "Users2" as const }] : []),
        ...(isFinance(user.role)
          ? [
              { href: "/app/reports/general", label: "التقرير العام", icon: "FileSpreadsheet" as const },
              { href: "/app/reports/projects", label: "تقرير المشاريع", icon: "ChartPie" as const },
              { href: "/app/reports/outstanding", label: "العمولات المستحقة", icon: "ReceiptText" as const },
              { href: "/app/reports/monthly", label: "التقرير الشهري", icon: "CalendarRange" as const },
            ]
          : []),
      ],
    });
  }
  const insights: NavGroup = { label: "الشركة", items: [] };
  if (manager || user.role === "ACCOUNTANT") insights.items.push({ href: "/app/people", label: "الأشخاص", icon: "UserCog" });
  if (manager) insights.items.push({ href: "/app/settings", label: "الإعدادات", icon: "Settings2" });
  insights.items.push({ href: "/app/account", label: "حسابي", icon: "UserRound" });
  groups.push(insights);

  return (
    <Shell
      groups={groups}
      user={{ name: user.name, role: roleLabel[user.role] }}
      workspace={{ name: user.agency.nameAr, tag: user.agency.plan === "trial" ? "نسخة تجريبية" : "اشتراك احترافي" }}
      search={isCrm(user.role) ? { action: "/app/leads", placeholder: "ابحث عن عميل بالاسم أو الهاتف", extra: { tab: "all" } } : { action: "/app/clients", placeholder: "ابحث عن عميل بالاسم أو الهاتف" }}
      signOut={signOut}
    >
      {children}
    </Shell>
  );
}
