"use client";

import { RotateCcw, TriangleAlert } from "lucide-react";
import { btn } from "@/components/ui";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-m border border-line bg-surface px-6 py-20 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-flag/10 text-flag">
        <TriangleAlert className="size-5" />
      </span>
      <p className="mt-4 font-display font-semibold text-ink">تعذّر تحميل هذه الصفحة</p>
      <p className="mt-1 max-w-sm text-caption text-slate">قد يكون الاتصال بقاعدة البيانات متقطعاً. حاول مرة أخرى، وإذا تكرر الخطأ أبلغ الدعم.</p>
      <button onClick={reset} className={`${btn("secondary")} mt-5`}>
        <RotateCcw className="size-4" /> إعادة المحاولة
      </button>
    </div>
  );
}
