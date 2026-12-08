"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { fmtPhone } from "@/lib/format";

export async function setUserActive(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const active = form.get("active") === "1";
  if (id === admin.id) return; // never lock yourself out
  const u = await prisma.user.findUnique({ where: { id }, select: { name: true, phone: true } });
  if (!u) return;
  await prisma.user.update({ where: { id }, data: { isActive: active } });
  await logAudit(admin.name, active ? "user.activate" : "user.deactivate", `${active ? "تفعيل" : "تعطيل"} حساب ${u.name} (${fmtPhone(u.phone)})`, "User", id);
  revalidatePath("/admin/users");
}
