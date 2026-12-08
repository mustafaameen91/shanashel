"use client";
import { Copy } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/client";
import { copyPreviousTargets } from "./actions";

export function CopyTargets({ period }: { period: string }) {
  return (
    <ActionForm action={copyPreviousTargets} className="flex items-center gap-2 [&_[role=alert]]:mt-0 [&_[role=status]]:mt-0">
      <input type="hidden" name="period" value={period} />
      <SubmitButton variant="secondary" size="sm"><Copy className="size-4" /> نسخ أهداف الشهر السابق</SubmitButton>
    </ActionForm>
  );
}
