"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAgency, MANAGERS } from "@/lib/session";
import { stageToneKeys } from "@/lib/labels";
import type { ActionResult } from "@/components/client";

const schema = z.object({
  name: z.string().trim().min(1, "اكتب اسم الوسم").max(40, "اسم الوسم طويل"),
  color: z.string().refine((c) => stageToneKeys.includes(c), "اختر لوناً"),
});

function done(message: string): ActionResult {
  revalidatePath("/app/settings/tags");
  revalidatePath("/app/clients", "layout");
  return { ok: true, message };
}
const dup = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

export async function createTag(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(MANAGERS);
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    await prisma.tag.create({ data: { agencyId: user.agencyId, ...parsed.data } });
  } catch (e) {
    if (dup(e)) return { error: "يوجد وسم بهذا الاسم" };
    throw e;
  }
  return done("أُضيف الوسم");
}

export async function updateTag(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(MANAGERS);
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    const { count } = await prisma.tag.updateMany({ where: { id: String(form.get("tagId") ?? ""), agencyId: user.agencyId }, data: parsed.data });
    if (!count) return { error: "الوسم غير موجود" };
  } catch (e) {
    if (dup(e)) return { error: "يوجد وسم بهذا الاسم" };
    throw e;
  }
  return done("حُفظ الوسم");
}

/** Removes the tag from every client, then deletes it. */
export async function deleteTag(form: FormData): Promise<void> {
  const user = await requireAgency(MANAGERS);
  await prisma.tag.deleteMany({ where: { id: String(form.get("tagId") ?? ""), agencyId: user.agencyId } });
  done("");
}
