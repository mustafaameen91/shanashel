"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { FINANCE, MANAGERS, requireAgency } from "@/lib/session";
import type { ActionResult } from "@/components/client";

/** One rate per agency per day (upsert). */
export async function saveFxRate(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(FINANCE);
  const parsed = z
    .object({
      rateDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "اختر التاريخ"),
      iqdPerUsd: z.coerce.number().min(100, "السعر غير منطقي").max(100000, "السعر غير منطقي"),
    })
    .safeParse({ rateDate: form.get("rateDate"), iqdPerUsd: String(form.get("iqdPerUsd") ?? "").replace(/[^\d.]/g, "") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "تحقق من الحقول" };
  const rateDate = new Date(`${parsed.data.rateDate}T00:00:00Z`);
  await prisma.fxRate.upsert({
    where: { agencyId_rateDate: { agencyId: user.agencyId, rateDate } },
    create: { agencyId: user.agencyId, rateDate, iqdPerUsd: parsed.data.iqdPerUsd },
    update: { iqdPerUsd: parsed.data.iqdPerUsd },
  });
  revalidatePath("/app/fx-rates");
  return { ok: true, message: "حُفظ سعر الصرف" };
}

export async function deleteFxRate(form: FormData) {
  const user = await requireAgency(MANAGERS);
  await prisma.fxRate.deleteMany({ where: { id: String(form.get("id")), agencyId: user.agencyId } });
  revalidatePath("/app/fx-rates");
}
