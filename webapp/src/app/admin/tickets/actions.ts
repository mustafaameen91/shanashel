"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { ticketStatusLabel } from "@/lib/labels";
import type { ActionResult } from "@/components/client";

const schema = z.object({
  id: z.string().min(1),
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]),
  adminNote: z.string().trim().max(2000).optional(),
});

export async function updateTicket(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "بيانات غير صالحة" };
  const { id, status, adminNote } = parsed.data;
  const t = await prisma.supportTicket.findUnique({ where: { id }, select: { subject: true } });
  if (!t) return { error: "البلاغ غير موجود" };
  await prisma.supportTicket.update({ where: { id }, data: { status, adminNote: adminNote || null } });
  await logAudit(admin.name, "ticket.update", `"${t.subject}" ← ${ticketStatusLabel[status]}${adminNote ? ` · ${adminNote}` : ""}`, "SupportTicket", id);
  revalidatePath("/admin", "layout");
  return { ok: true, message: "تم حفظ التحديث" };
}
