"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { logAudit } from "@/lib/audit";

export async function decideVerification(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const approve = form.get("decision") === "approve";
  const v = await prisma.verification.findUnique({ where: { id }, include: { listing: { select: { id: true, titleAr: true } }, agent: { select: { name: true } } } });
  if (!v || v.status !== "PENDING") return;
  await prisma.$transaction([
    prisma.verification.update({ where: { id }, data: { status: approve ? "APPROVED" : "REJECTED" } }),
    ...(approve ? [prisma.listing.update({ where: { id: v.listingId }, data: { isVerified: true } })] : []),
  ]);
  await logAudit(
    admin.name,
    approve ? "verification.approve" : "verification.reject",
    `${approve ? "اعتماد" : "رفض"} توثيق "${v.listing.titleAr}" (الوكيل: ${v.agent.name})`,
    "Verification",
    id,
  );
  revalidatePath("/admin", "layout");
}
