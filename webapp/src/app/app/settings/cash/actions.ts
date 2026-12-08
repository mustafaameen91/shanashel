"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { MANAGERS, requireAgency } from "@/lib/session";

/** A category with entries can't be deleted (history keeps it); disable it instead. */
export async function deleteCategory(form: FormData) {
  const user = await requireAgency(MANAGERS);
  const c = await prisma.cashCategory.findFirst({
    where: { id: String(form.get("id")), agencyId: user.agencyId },
    include: { _count: { select: { entries: true } } },
  });
  if (!c || c._count.entries > 0) return;
  await prisma.cashCategory.delete({ where: { id: c.id } });
  revalidatePath("/app/settings", "layout");
}
