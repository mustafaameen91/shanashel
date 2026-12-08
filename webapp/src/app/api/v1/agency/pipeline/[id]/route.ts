import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { MANAGERS } from "@/lib/session";
import { colorKey, ok, parseBody, staffRoute } from "@/lib/mobile-agency";

type P = { id: string };
const locked = (s: { isDefault: boolean; isWon: boolean; isLost: boolean }) => s.isDefault || s.isWon || s.isLost;

const schema = z.object({
  name: z.string().trim().min(2, "اسم المرحلة قصير").max(40, "اسم المرحلة طويل").optional(),
  color: z.string().nullable().optional(),
  isDefault: z.boolean().optional(),
  isWon: z.boolean().optional(),
  isLost: z.boolean().optional(),
});

// PATCH /api/v1/agency/pipeline/:id — rename / recolour. Entry/won/lost flags are locked per
// track (web rule); trying to change one returns 409 stage_flags_locked.
export const PATCH = staffRoute<P>(async (req, user, { id }) => {
  const s = await prisma.leadStage.findFirst({ where: { id, agencyId: user.agencyId } });
  if (!s) return fail(404, "stage_not_found");
  const b = await parseBody(req, schema);
  if ((b.isDefault !== undefined && b.isDefault !== s.isDefault) || (b.isWon !== undefined && b.isWon !== s.isWon) || (b.isLost !== undefined && b.isLost !== s.isLost)) {
    return fail(409, "stage_flags_locked", "مراحل البداية والفوز والخسارة ثابتة لكل مسار");
  }
  await prisma.leadStage.update({ where: { id: s.id }, data: { name: b.name, color: b.color !== undefined ? colorKey(b.color) : undefined } });
  return ok({ ok: true });
}, MANAGERS);

// DELETE /api/v1/agency/pipeline/:id — only unlocked stages with no leads (web rule).
export const DELETE = staffRoute<P>(async (_req, user, { id }) => {
  const s = await prisma.leadStage.findFirst({ where: { id, agencyId: user.agencyId }, include: { _count: { select: { leads: true } } } });
  if (!s) return fail(404, "stage_not_found");
  if (locked(s)) return fail(409, "stage_locked", "لا يمكن حذف مرحلة البداية أو الفوز أو الخسارة");
  if (s._count.leads > 0) return fail(409, "stage_has_leads", "انقل الطلبات من هذه المرحلة أولاً");
  await prisma.leadStage.delete({ where: { id: s.id } });
  return ok({ ok: true });
}, MANAGERS);
