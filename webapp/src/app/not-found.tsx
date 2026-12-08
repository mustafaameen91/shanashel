import Link from "next/link";
import { btn } from "@/components/ui";
import { Lattice } from "@/components/brand/Lattice";

export default function NotFound() {
  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden bg-paper px-6">
      <Lattice className="absolute inset-0 size-full text-petrol/[0.05]" />
      <div className="relative text-center">
        <p className="num font-display text-[88px] font-bold leading-none text-petrol/20">404</p>
        <h1 className="mt-2 text-displayS font-bold text-ink">الصفحة غير موجودة</h1>
        <p className="mt-2 text-slate">ربما نُقلت أو أن الرابط غير صحيح.</p>
        <Link href="/" className={`${btn("primary")} mt-6`}>العودة إلى الرئيسية</Link>
      </div>
    </main>
  );
}
