import { requireAgency, MANAGERS } from "@/lib/session";
import { PageHeader } from "@/components/ui";
import { SettingsNav } from "./SettingsNav";

// Settings is split into one route per tab so each area owns its own page.
export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  await requireAgency(MANAGERS);
  return (
    <>
      <PageHeader title="الإعدادات" description="بيانات الشركة وطريقة عمل الفريق في شناشيل." />
      <SettingsNav />
      {children}
    </>
  );
}
