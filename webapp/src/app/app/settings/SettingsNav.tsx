"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/ui";

const TABS = [
  { href: "/app/settings/company", label: "بيانات الشركة" },
  { href: "/app/settings/pipeline", label: "مراحل خط المبيعات" },
  { href: "/app/team", label: "الفريق" },
  { href: "/app/settings/tags", label: "الوسوم" },
  { href: "/app/settings/whatsapp", label: "قوالب واتساب" },
  { href: "/app/settings/projects", label: "المشاريع" },
  { href: "/app/settings/meta", label: "إعلانات ميتا" },
  { href: "/app/settings/cash", label: "تصنيفات الصندوق" },
  { href: "/app/settings/notifications", label: "الإشعارات" },
];

export function SettingsNav() {
  const path = usePathname();
  return (
    <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-line">
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={cx(
            "-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-body transition-colors",
            path.startsWith(t.href) ? "border-petrol font-medium text-petrol" : "border-transparent text-slate hover:text-ink",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
