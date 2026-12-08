import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { MANAGERS } from "@/lib/session";
import { ok, parseBody, staffRoute } from "@/lib/mobile-agency";

const schema = z.object({ order: z.array(z.string()).min(1) });

// POST /api/v1/agency/pipeline/reorder {order:[ids of ONE track]} — working stages only; the
// entry stage stays first and closing stages keep their slots (web rule).
export const POST = staffRoute(async (req, user) => {
  const { order } = await parseBody(req, schema);
  const first = await prisma.leadStage.findFirst({ where: { id: order[0], agencyId: user.agencyId }, select: { track: true } });
  if (!first) return fail(400, "invalid_order");
  const stages = await prisma.leadStage.findMany({ where: { agencyId: user.agencyId, track: first.track }, orderBy: { sort: "asc" } });
  const ids = new Set(stages.map((s) => s.id));
  if (order.length !== stages.length || new Set(order).size !== order.length || !order.every((id) => ids.has(id))) return fail(400, "invalid_order");
  const pinnedMoved = stages.some((s, i) => (s.isDefault || s.isWon || s.isLost) && order[i] !== s.id);
  if (pinnedMoved) return fail(409, "stage_locked", "مرحلة البداية ومراحل الإغلاق ثابتة في مكانها");
  await prisma.$transaction(order.map((id, sort) => prisma.leadStage.update({ where: { id }, data: { sort } })));
  return ok({ ok: true });
}, MANAGERS);
