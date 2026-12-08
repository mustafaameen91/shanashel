"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Track } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAgency, isManager, allowedTracks, CRM } from "@/lib/session";
import { notify } from "@/lib/notify";
import { CAN_WORK, canWorkTrack, eligibleRoles, effectiveSla, slaDeadline } from "@/lib/leads";
import { normalizePhone } from "@/lib/format";
import { MAX_ROWS } from "./csv";

/** Which of these phones already exist in the agency as a client with leads ("lead") or a plain client. */
export async function checkDuplicates(phones: string[]): Promise<Record<string, "lead" | "client">> {
  const user = await requireAgency(CRM);
  const list = [...new Set(z.array(z.string().max(40)).max(MAX_ROWS).parse(phones).map((p) => normalizePhone(p)).filter((p): p is string => !!p))];
  if (!list.length) return {};
  const clients = await prisma.client.findMany({
    where: { agencyId: user.agencyId, phone: { in: list } },
    select: { phone: true, _count: { select: { leads: true } } },
  });
  return Object.fromEntries(clients.map((c) => [c.phone, c._count.leads ? "lead" : "client"]));
}

const rowSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(40),
  track: z.enum(["SALE", "RENT"]),
  source: z.enum(["LISTING", "WALK_IN", "PHONE", "WHATSAPP", "META_ADS", "REFERRAL", "IMPORT", "EXHIBITION", "OTHER"]).default("IMPORT"),
  interest: z.string().max(2000).optional(),
  slaMinutes: z.number().int().min(0).max(100000).optional(),
  project: z.string().trim().max(200).optional(),
});
const importSchema = z.object({
  rows: z.array(z.unknown()).min(1, "لا توجد صفوف للاستيراد").max(MAX_ROWS, `الحد الأقصى ${MAX_ROWS} صف في المرة الواحدة`),
  projectId: z.string().min(1, "اختر المشروع الافتراضي"),
  assigneeIds: z.array(z.string()).max(500).optional(),
  importDuplicates: z.boolean().optional(),
});

export type ImportResult =
  | { ok: true; received: number; created: number; unassigned: number; skippedDuplicates: number; failed: number; errors: { row: number; message: string }[] }
  | { error: string };

/** Validate again on the server, skip duplicates (unless asked), distribute per track, insert in bulk. */
export async function importLeads(input: unknown): Promise<ImportResult> {
  const user = await requireAgency(CRM);
  const parsed = importSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "بيانات الاستيراد غير صالحة" };
  const { rows, assigneeIds, importDuplicates, projectId: defaultProjectId } = parsed.data;
  const a = user.agencyId;

  const projects = await prisma.project.findMany({ where: { agencyId: a, isActive: true }, select: { id: true, nameAr: true } });
  if (!projects.some((p) => p.id === defaultProjectId)) return { error: "المشروع الافتراضي غير موجود أو متوقف" };
  const projectByName = new Map(projects.map((p) => [p.nameAr.trim().toLowerCase(), p.id]));
  const projectFor = (name?: string) => (name && projectByName.get(name.trim().toLowerCase())) || defaultProjectId;

  const stages = await prisma.leadStage.findMany({ where: { agencyId: a, isDefault: true }, select: { id: true, track: true } });
  const stageFor = (t: Track) => stages.find((s) => s.track === t)?.id;

  const tracks = allowedTracks(user.role);
  const errors: { row: number; message: string }[] = [];
  const valid: (z.infer<typeof rowSchema> & { phone: string })[] = [];
  rows.forEach((raw, i) => {
    const row = i + 1; // position in the submitted (already pre-validated) list
    const r = rowSchema.safeParse(raw);
    const phone = r.success ? normalizePhone(r.data.phone) : null;
    if (!r.success) return void errors.push({ row, message: "صف غير صالح" });
    if (!phone) return void errors.push({ row, message: "رقم هاتف غير صالح" });
    if (!tracks.includes(r.data.track)) return void errors.push({ row, message: "لا تملك صلاحية هذا المسار" });
    if (!stageFor(r.data.track)) return void errors.push({ row, message: `لا توجد مرحلة بداية لمسار ${r.data.track === "SALE" ? "البيع" : "الإيجار"}. أضفها من إعدادات المراحل.` });
    valid.push({ ...r.data, phone });
  });

  // Duplicates: phones already in the agency, or repeated inside the file.
  const existing = await prisma.client.findMany({ where: { agencyId: a, phone: { in: [...new Set(valid.map((v) => v.phone))] } }, select: { id: true, phone: true } });
  const known = new Set(existing.map((c) => c.phone));
  let skippedDuplicates = 0;
  let list = valid;
  if (!importDuplicates) {
    const seen = new Set<string>();
    list = valid.filter((v) => {
      if (known.has(v.phone) || seen.has(v.phone)) return void skippedDuplicates++, false;
      seen.add(v.phone);
      return true;
    });
  }

  // Agents import for themselves; managers distribute (chosen people, or every eligible agent of the track).
  const manager = isManager(user.role);
  const chosen = manager && !!assigneeIds?.length;
  const people = manager
    ? await prisma.user.findMany({
        where: { agencyId: a, ...CAN_WORK, ...(chosen ? { id: { in: assigneeIds } } : {}) },
        select: { id: true, role: true },
        orderBy: { createdAt: "asc" },
      })
    : [];
  const poolFor = (t: Track): string[] => {
    if (!manager) return [user.id];
    if (chosen) return assigneeIds!.filter((id) => people.some((p) => p.id === id && canWorkTrack(p.role, t)));
    return people.filter((p) => eligibleRoles(t).includes(p.role)).map((p) => p.id);
  };

  // Clients: reuse by phone (unique per agency), create the rest in one go.
  const fresh = new Map<string, string>();
  for (const v of list) if (!known.has(v.phone) && !fresh.has(v.phone)) fresh.set(v.phone, v.name);
  if (fresh.size) {
    await prisma.client.createMany({
      data: [...fresh].map(([phone, name]) => ({ agencyId: a, name, phone, createdById: user.id })),
      skipDuplicates: true,
    });
  }
  const clientId = new Map(
    (await prisma.client.findMany({ where: { agencyId: a, phone: { in: [...new Set(list.map((v) => v.phone))] } }, select: { id: true, phone: true } })).map((c) => [c.phone, c.id]),
  );

  const now = new Date();
  let created = 0;
  let unassigned = 0;
  const perAgent: Record<string, number> = {};
  for (const track of ["SALE", "RENT"] as const) {
    const batch = list.filter((v) => v.track === track);
    if (!batch.length) continue;
    const pool = poolFor(track);
    const data = batch.map((v, idx) => {
      const agentId = pool.length ? pool[idx % pool.length] : null;
      if (agentId) perAgent[agentId] = (perAgent[agentId] ?? 0) + 1;
      else unassigned++;
      return {
        agencyId: a,
        clientId: clientId.get(v.phone)!,
        stageId: stageFor(track)!,
        track,
        purpose: track,
        source: v.source,
        interest: v.interest || null,
        projectId: projectFor(v.project),
        slaMinutes: v.slaMinutes ?? null,
        agentId,
        assignedAt: agentId ? now : null,
        // No response timer when the importer will work the lead themself (same rule as manual create).
        slaDueAt: agentId && agentId !== user.id ? slaDeadline(effectiveSla(v.slaMinutes, user.agency.defaultSlaMin), now) : null,
        createdById: user.id,
      };
    });
    created += (await prisma.lead.createMany({ data })).count;
  }

  // One summary notification per agent, not one per lead.
  for (const [agentId, count] of Object.entries(perAgent)) {
    if (agentId === user.id) continue;
    await notify(a, [agentId], { type: "LEAD_ASSIGNED", title: `أُسند إليك ${count} طلب جديد`, body: `من عملية استيراد قام بها ${user.name}`, link: "/app/leads" });
  }

  revalidatePath("/app/leads");
  revalidatePath("/app/pipeline");
  return { ok: true, received: rows.length, created, unassigned, skippedDuplicates, failed: errors.length, errors: errors.slice(0, 500) };
}
