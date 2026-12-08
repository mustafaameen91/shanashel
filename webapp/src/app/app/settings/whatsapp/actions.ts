"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAgency, MANAGERS } from "@/lib/session";
import type { ActionResult } from "@/components/client";

const schema = z.object({
  name: z.string().trim().min(1, "اكتب اسم القالب").max(60, "اسم القالب طويل"),
  body: z.string().trim().min(1, "اكتب نص الرسالة").max(2000, "الرسالة طويلة"),
  sort: z.coerce.number().int().min(0).max(999).optional().default(0),
});

function done(message: string): ActionResult {
  revalidatePath("/app/settings/whatsapp");
  return { ok: true, message };
}

export async function saveTemplate(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(MANAGERS);
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const id = String(form.get("templateId") ?? "");
  if (id) {
    const { count } = await prisma.whatsappTemplate.updateMany({ where: { id, agencyId: user.agencyId }, data: parsed.data });
    if (!count) return { error: "القالب غير موجود" };
    return done("حُفظ القالب");
  }
  await prisma.whatsappTemplate.create({ data: { agencyId: user.agencyId, ...parsed.data } });
  return done("أُضيف القالب");
}

export async function deleteTemplate(form: FormData): Promise<void> {
  const user = await requireAgency(MANAGERS);
  await prisma.whatsappTemplate.deleteMany({ where: { id: String(form.get("templateId") ?? ""), agencyId: user.agencyId } });
  revalidatePath("/app/settings/whatsapp");
}
