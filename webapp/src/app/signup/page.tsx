import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { currentUser } from "@/lib/session";
import { SignupForm } from "./SignupForm";

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const user = await currentUser();
  if (user && user.role !== "SEEKER") redirect(user.role === "ADMIN" ? "/admin" : "/app");
  const { phone } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface px-6 py-10">
      <div className="w-full max-w-[400px]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-horizontal-color.png" alt="شناشيل" className="mb-10 h-10 w-auto" />
        <SignupForm initialPhone={typeof phone === "string" ? phone : undefined} />
        <p className="mt-10 flex items-center gap-2 text-caption text-slate">
          <ShieldCheck className="size-4 text-petrol" /> دخول آمن برمز لمرة واحدة، بلا كلمات مرور.
        </p>
      </div>
    </main>
  );
}
