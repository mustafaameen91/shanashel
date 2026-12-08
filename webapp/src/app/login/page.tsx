import { redirect } from "next/navigation";
import { CalendarClock, Columns3, HandCoins, ShieldCheck } from "lucide-react";
import { currentUser } from "@/lib/session";
import { LoginForm } from "./LoginForm";
import { Lattice } from "@/components/brand/Lattice";

const FEATURES = [
  { icon: Columns3, title: "خط مبيعات حي", text: "كل طلب من أول اتصال حتى التوقيع، مع مؤقّت رد لكل وكيل." },
  { icon: CalendarClock, title: "المعاينات والإعلانات", text: "جدول المعاينات وإعلاناتك على منصة شناشيل في مكان واحد." },
  { icon: HandCoins, title: "العمولات والصندوق", text: "توزيع العمولة على الفريق والشركاء، والرصيد محسوب من الحركات الفعلية." },
];

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const user = await currentUser();
  if (user) redirect(user.role === "ADMIN" ? "/admin" : "/app");
  const { e } = await searchParams;
  const demo = process.env.NODE_ENV !== "production" || process.env.DEMO_MODE === "1";

  return (
    <main className="grid min-h-screen bg-surface lg:grid-cols-[minmax(440px,5fr)_7fr]">
      {/* Form */}
      <section className="flex items-center justify-center px-6 py-10 sm:px-12">
        <div className="w-full max-w-[400px]">
          <img src="/brand/logo-horizontal-color.png" alt="شناشيل" className="mb-10 h-10 w-auto" />
          {e === "suspended" && (
            <p className="mb-6 rounded-s bg-flag/10 px-3.5 py-2.5 text-caption text-flag">
              حساب الشركة موقوف حالياً. تواصل مع إدارة شناشيل.
            </p>
          )}
          <LoginForm demo={demo} />
          <p className="mt-6 text-caption text-slate">
            شركة عقارية جديدة؟{" "}
            <a href="/signup" className="font-medium text-petrol hover:underline">ابدأ تجربة مجانية لمدة 14 يوماً</a>
          </p>
          <p className="mt-10 flex items-center gap-2 text-caption text-slate">
            <ShieldCheck className="size-4 text-petrol" /> دخول آمن برمز لمرة واحدة، بلا كلمات مرور.
          </p>
        </div>
      </section>

      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-petrolDeep lg:block">
        <img src="/listings/p12.webp" alt="" className="absolute inset-0 size-full object-cover opacity-35 mix-blend-luminosity" />
        <div className="absolute inset-0 bg-gradient-to-t from-petrolDeep via-petrolDeep/80 to-petrolDeep/40" />
        <Lattice className="absolute inset-0 size-full text-white/[0.05]" />

        <div className="relative flex h-full flex-col justify-between p-12 xl:p-16">
          <span className="self-start rounded-full bg-white/10 px-3 py-1 text-caption text-white/85 ring-1 ring-inset ring-white/15">
            منصة الشركات العقارية في العراق
          </span>

          <div>
            <h2 className="max-w-xl text-[44px] font-bold leading-[1.2] tracking-[-0.02em] text-white">
              من أول اتصال إلى آخر دينار عمولة، في مكان واحد.
            </h2>
            <div className="mt-10 grid max-w-2xl gap-6 xl:grid-cols-3">
              {FEATURES.map((f) => (
                <div key={f.title}>
                  <span className="grid size-10 place-items-center rounded-m bg-white/10 text-white ring-1 ring-inset ring-white/15">
                    <f.icon className="size-5" strokeWidth={1.75} />
                  </span>
                  <p className="mt-3 font-display font-semibold text-white">{f.title}</p>
                  <p className="mt-1 text-caption leading-6 text-white/65">{f.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </aside>
    </main>
  );
}
