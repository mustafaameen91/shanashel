"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAgency, isAgent, MANAGERS, type AgencyUser } from "@/lib/session";
import { normalizePhone } from "@/lib/format";
import { stageToneKeys } from "@/lib/labels";
import type { ActionResult } from "@/components/client";

const opt = (max: number) => z.string().trim().max(max, "النص طويل").optional().transform((v) => v || null);
const schema = z.object({
  name: z.string().trim().min(2, "اكتب اسم العميل").max(120),
  phone: z.string().trim().min(1, "اكتب رقم الهاتف"),
  altPhone: opt(30),
  email: z.string().trim().email("البريد الإلكتروني غير صحيح").max(120).optional().or(z.literal("")).transform((v) => v || null),
  address: opt(500),
  nationalIdNo: opt(60),
  notes: opt(5000),
});

function parse(form: FormData) {
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message } as const;
  const d = parsed.data;
  const phone = normalizePhone(d.phone);
  if (!phone) return { error: "رقم الهاتف غير صحيح. اكتبه بصيغة 07XX XXX XXXX" } as const;
  let altPhone: string | null = null;
  if (d.altPhone) {
    altPhone = normalizePhone(d.altPhone);
    if (!altPhone) return { error: "الهاتف الثاني غير صحيح" } as const;
  }
  return { data: { ...d, phone, altPhone } } as const;
}

async function phoneTaken(agencyId: string, phone: string, exceptId?: string) {
  const other = await prisma.client.findUnique({ where: { agencyId_phone: { agencyId, phone } }, select: { id: true, name: true } });
  return other && other.id !== exceptId ? other : null;
}

/** Agents only reach clients they have a lead with. */
const visible = (user: AgencyUser, id: string): Prisma.ClientWhereInput => ({
  id, agencyId: user.agencyId, ...(isAgent(user.role) ? { leads: { some: { agentId: user.id } } } : {}),
});

/** Agents add clients through a new lead instead, so a client never falls outside their view. */
export async function createClient(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency([...MANAGERS, "ACCOUNTANT"]);
  const r = parse(form);
  if ("error" in r) return { error: r.error };
  const taken = await phoneTaken(user.agencyId, r.data.phone);
  if (taken) return { error: `هذا الرقم مسجّل مسبقاً باسم «${taken.name}».` };
  await prisma.client.create({ data: { agencyId: user.agencyId, createdById: user.id, ...r.data } });
  revalidatePath("/app/clients");
  return { ok: true, message: "أُضيف العميل" };
}

export async function updateClient(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency();
  const client = await prisma.client.findFirst({ where: visible(user, String(form.get("clientId") ?? "")), select: { id: true } });
  if (!client) return { error: "العميل غير موجود" };
  const r = parse(form);
  if ("error" in r) return { error: r.error };
  const taken = await phoneTaken(user.agencyId, r.data.phone, client.id);
  if (taken) return { error: `هذا الرقم مسجّل لعميل آخر باسم «${taken.name}».` };
  await prisma.client.updateMany({ where: { id: client.id, agencyId: user.agencyId }, data: r.data });
  revalidatePath(`/app/clients/${client.id}`);
  revalidatePath("/app/clients");
  return { ok: true, message: "حُفظت البيانات" };
}

/** Managers only, and only a client with no leads, sales or viewings (Lintel rule). */
export async function deleteClient(form: FormData): Promise<void> {
  const user = await requireAgency(MANAGERS);
  const id = String(form.get("clientId") ?? "");
  const c = await prisma.client.findFirst({ where: { id, agencyId: user.agencyId }, include: { _count: { select: { leads: true, sales: true, viewings: true } } } });
  if (!c) redirect("/app/clients");
  if (c._count.leads > 0 || c._count.sales > 0 || c._count.viewings > 0) redirect(`/app/clients/${id}?e=in_use`);
  await prisma.$transaction([
    prisma.activity.deleteMany({ where: { clientId: id, agencyId: user.agencyId } }),
    prisma.client.deleteMany({ where: { id, agencyId: user.agencyId } }),
  ]);
  revalidatePath("/app/clients");
  redirect("/app/clients");
}

const tagName = z.string().trim().min(1, "اكتب اسم الوسم").max(40, "اسم الوسم طويل");

/** Inline tagging: pick an existing tag or type a new name (created on the fly, idempotent by name). */
export async function addClientTag(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency();
  const client = await prisma.client.findFirst({ where: visible(user, String(form.get("clientId") ?? "")), select: { id: true } });
  if (!client) return { error: "العميل غير موجود" };
  const tagId = String(form.get("tagId") ?? "");
  let tag: { id: string } | null = null;
  if (tagId) {
    tag = await prisma.tag.findFirst({ where: { id: tagId, agencyId: user.agencyId }, select: { id: true } });
  } else {
    const name = tagName.safeParse(form.get("name") ?? "");
    if (!name.success) return { error: name.error.issues[0].message };
    const color = String(form.get("color") ?? "petrol");
    tag = await prisma.tag.upsert({
      where: { agencyId_name: { agencyId: user.agencyId, name: name.data } },
      update: {},
      create: { agencyId: user.agencyId, name: name.data, color: stageToneKeys.includes(color) ? color : "petrol" },
      select: { id: true },
    });
  }
  if (!tag) return { error: "الوسم غير موجود" };
  await prisma.client.update({ where: { id: client.id }, data: { tags: { connect: { id: tag.id } } } });
  revalidatePath(`/app/clients/${client.id}`);
  revalidatePath("/app/clients");
  return { ok: true };
}

export async function removeClientTag(form: FormData): Promise<void> {
  const user = await requireAgency();
  const client = await prisma.client.findFirst({ where: visible(user, String(form.get("clientId") ?? "")), select: { id: true } });
  const tag = await prisma.tag.findFirst({ where: { id: String(form.get("tagId") ?? ""), agencyId: user.agencyId }, select: { id: true } });
  if (!client || !tag) return;
  await prisma.client.update({ where: { id: client.id }, data: { tags: { disconnect: { id: tag.id } } } });
  revalidatePath(`/app/clients/${client.id}`);
  revalidatePath("/app/clients");
}
