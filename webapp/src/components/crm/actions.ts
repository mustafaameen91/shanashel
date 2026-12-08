"use server";
import { prisma } from "@/lib/db";
import { requireAgency } from "@/lib/session";

/** Lazy template load for <WhatsAppButton> when the page did not pass them. */
export async function getWhatsappTemplates() {
  const user = await requireAgency();
  return prisma.whatsappTemplate.findMany({
    where: { agencyId: user.agencyId },
    orderBy: [{ sort: "asc" }, { name: "asc" }],
    select: { id: true, name: true, body: true },
  });
}
