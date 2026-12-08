"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ViewingStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAgency, isAgent, CRM, type AgencyUser } from "@/lib/session";
import { fmtDateTime } from "@/lib/format";
import type { ActionResult } from "@/components/client";

const bookSchema = z.object({
  clientId: z.string().min(1, "اختر العميل"),
  listingId: z.string().min(1, "اختر العقار"),
  agentId: z.string().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "اختر التاريخ"),
  time: z.string().regex(/^\d{2}:\d{2}$/, "اختر الوقت"),
  note: z.string().trim().max(500).optional(),
});

/** The client's open lead, preferring one on this listing, so the activity shows on the lead timeline too. */
async function openLeadId(agencyId: string, clientId: string, listingId: string) {
  const leads = await prisma.lead.findMany({
    where: { agencyId, clientId, closedAt: null },
    select: { id: true, listingId: true },
    orderBy: { createdAt: "desc" },
  });
  return (leads.find((l) => l.listingId === listingId) ?? leads[0])?.id ?? null;
}

export async function bookViewing(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(CRM);
  const r = bookSchema.safeParse(Object.fromEntries(form));
  if (!r.success) return { error: r.error.issues[0]?.message ?? "تحقق من الحقول" };
  const d = r.data;
  const a = user.agencyId;

  const scheduledAt = new Date(`${d.date}T${d.time}:00`);
  if (Number.isNaN(scheduledAt.getTime())) return { error: "التاريخ أو الوقت غير صحيح" };
  if (scheduledAt.getTime() < Date.now() - 5 * 60_000) return { error: "لا يمكن حجز معاينة في وقت مضى" };

  const agentId = isAgent(user.role) ? user.id : d.agentId || user.id;
  const [client, listing, agent] = await Promise.all([
    prisma.client.findFirst({ where: { id: d.clientId, agencyId: a } }),
    prisma.listing.findFirst({ where: { id: d.listingId, agencyId: a, status: { not: "ARCHIVED" } } }),
    prisma.user.findFirst({ where: { id: agentId, agencyId: a, isActive: true, role: { in: CRM } } }),
  ]);
  if (!client) return { error: "العميل غير موجود" };
  if (!listing) return { error: "العقار غير متاح" };
  if (!agent) return { error: "الوكيل غير متاح" };

  const leadId = await openLeadId(a, client.id, listing.id);
  await prisma.$transaction([
    prisma.viewing.create({
      data: { agencyId: a, clientId: client.id, listingId: listing.id, agentId: agent.id, scheduledAt, status: "CONFIRMED", note: d.note || null },
    }),
    prisma.activity.create({
      data: {
        agencyId: a, clientId: client.id, leadId, authorId: user.id, type: "VIEWING",
        body: `حُجزت معاينة لـ«${listing.titleAr}» في ${fmtDateTime(scheduledAt)} مع ${agent.name}`,
      },
    }),
  ]);
  revalidatePath("/app/viewings");
  revalidatePath("/app");
  return { ok: true, message: "تم حجز المعاينة" };
}

async function findOwn(user: AgencyUser, id: string) {
  return prisma.viewing.findFirst({
    where: { id, agencyId: user.agencyId, ...(isAgent(user.role) ? { agentId: user.id } : {}) },
    include: { listing: { select: { titleAr: true } } },
  });
}

const allowed: Record<ViewingStatus, ViewingStatus[]> = {
  REQUESTED: ["CONFIRMED", "CANCELLED", "RESCHEDULED", "REJECTED"],
  CONFIRMED: ["COMPLETED", "NO_SHOW", "CANCELLED", "RESCHEDULED"],
  COMPLETED: [], NO_SHOW: [], CANCELLED: [], RESCHEDULED: ["CONFIRMED", "CANCELLED", "RESCHEDULED", "REJECTED"], REJECTED: [],
};

async function move(form: FormData, to: ViewingStatus) {
  const user = await requireAgency(CRM);
  const v = await findOwn(user, String(form.get("id")));
  if (!v || !allowed[v.status].includes(to)) return;
  await prisma.viewing.update({ where: { id: v.id }, data: { status: to } });
  if (to === "NO_SHOW") {
    await prisma.activity.create({
      data: {
        agencyId: user.agencyId, clientId: v.clientId, leadId: await openLeadId(user.agencyId, v.clientId, v.listingId),
        authorId: user.id, type: "VIEWING", body: `لم يحضر العميل معاينة «${v.listing.titleAr}»`,
      },
    });
  }
  revalidatePath("/app/viewings");
  revalidatePath("/app");
}

export async function confirmViewing(form: FormData) { await move(form, "CONFIRMED"); }
export async function cancelViewing(form: FormData) { await move(form, "CANCELLED"); }
export async function noShowViewing(form: FormData) { await move(form, "NO_SHOW"); }

export async function completeViewing(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(CRM);
  const outcome = String(form.get("outcome") ?? "").trim();
  if (outcome.length < 3) return { error: "اكتب نتيجة المعاينة باختصار" };
  if (outcome.length > 1000) return { error: "النتيجة طويلة جداً" };
  const v = await findOwn(user, String(form.get("id")));
  if (!v || v.status !== "CONFIRMED") return { error: "لا يمكن إتمام هذه المعاينة" };
  await prisma.$transaction([
    prisma.viewing.update({ where: { id: v.id }, data: { status: "COMPLETED", outcome } }),
    prisma.activity.create({
      data: {
        agencyId: user.agencyId, clientId: v.clientId, leadId: await openLeadId(user.agencyId, v.clientId, v.listingId),
        authorId: user.id, type: "VIEWING", body: `تمّت معاينة «${v.listing.titleAr}»: ${outcome}`,
      },
    }),
  ]);
  revalidatePath("/app/viewings");
  revalidatePath("/app");
  return { ok: true };
}

const rescheduleSchema = z.object({
  id: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "اختر التاريخ"),
  time: z.string().regex(/^\d{2}:\d{2}$/, "اختر الوقت"),
  note: z.string().trim().min(3, "اكتب ملاحظة للعميل توضّح سبب تغيير الموعد").max(500, "الملاحظة طويلة جداً"),
});

/** New time + a note for the buyer; the viewing waits as RESCHEDULED until confirmed. */
export async function rescheduleViewing(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(CRM);
  const r = rescheduleSchema.safeParse(Object.fromEntries(form));
  if (!r.success) return { error: r.error.issues[0]?.message ?? "تحقق من الحقول" };
  const v = await findOwn(user, r.data.id);
  if (!v || !allowed[v.status].includes("RESCHEDULED")) return { error: "لا يمكن تغيير موعد هذه المعاينة" };
  const scheduledAt = new Date(`${r.data.date}T${r.data.time}:00`);
  if (Number.isNaN(scheduledAt.getTime())) return { error: "التاريخ أو الوقت غير صحيح" };
  if (scheduledAt.getTime() < Date.now()) return { error: "اختر موعداً قادماً" };
  await prisma.$transaction([
    prisma.viewing.update({ where: { id: v.id }, data: { status: "RESCHEDULED", scheduledAt, agencyNote: r.data.note } }),
    prisma.activity.create({
      data: {
        agencyId: user.agencyId, clientId: v.clientId, leadId: await openLeadId(user.agencyId, v.clientId, v.listingId), authorId: user.id, type: "VIEWING",
        body: `تغيّر موعد معاينة «${v.listing.titleAr}» إلى ${fmtDateTime(scheduledAt)}: ${r.data.note}`,
      },
    }),
  ]);
  revalidatePath("/app/viewings");
  revalidatePath("/app");
  return { ok: true, message: "تم تغيير الموعد" };
}

export async function rejectViewing(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(CRM);
  const note = String(form.get("note") ?? "").trim();
  if (note.length < 3) return { error: "اكتب سبب الرفض ليظهر للعميل" };
  if (note.length > 500) return { error: "السبب طويل جداً" };
  const v = await findOwn(user, String(form.get("id")));
  if (!v || !allowed[v.status].includes("REJECTED")) return { error: "لا يمكن رفض هذه المعاينة" };
  await prisma.$transaction([
    prisma.viewing.update({ where: { id: v.id }, data: { status: "REJECTED", agencyNote: note } }),
    prisma.activity.create({
      data: {
        agencyId: user.agencyId, clientId: v.clientId, leadId: await openLeadId(user.agencyId, v.clientId, v.listingId), authorId: user.id, type: "VIEWING",
        body: `رُفض طلب معاينة «${v.listing.titleAr}»: ${note}`,
      },
    }),
  ]);
  revalidatePath("/app/viewings");
  revalidatePath("/app");
  return { ok: true, message: "تم رفض الطلب" };
}
