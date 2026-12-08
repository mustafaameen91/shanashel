import { z } from "zod";
import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { ensureDefaultStages } from "@/lib/pipeline";
import { MANAGERS } from "@/lib/session";
import { colorHex, colorKey, leadScope, ok, parseBody, staffRoute, trackFor } from "@/lib/mobile-agency";

// GET /api/v1/agency/pipeline[?track=SALE|RENT] — stages of one track (default SALE, or the
// agent's own track), each with the caller-visible lead count.
export const GET = staffRoute(async (req, user) => {
  const track = trackFor(user, new URL(req.url).searchParams.get("track"));
  if (!track) return fail(403, "track_forbidden");
  await ensureDefaultStages(user.agencyId);
  const [stages, counts] = await Promise.all([
    prisma.leadStage.findMany({ where: { agencyId: user.agencyId, track }, orderBy: { sort: "asc" } }),
    prisma.lead.groupBy({ by: ["stageId"], where: { ...leadScope(user), track }, _count: { _all: true } }),
  ]);
  const n = new Map(counts.map((c) => [c.stageId, c._count._all]));
  return ok(
    stages.map((s) => ({
      id: s.id, name: s.name, color: colorHex(s.color), colorKey: s.color, track: s.track, sort: s.sort,
      isDefault: s.isDefault, isWon: s.isWon, isLost: s.isLost, leadsCount: n.get(s.id) ?? 0,
    })),
  );
});

const schema = z.object({
  name: z.string().trim().min(2, "اسم المرحلة قصير").max(40, "اسم المرحلة طويل"),
  color: z.string().nullable().optional(),
  track: z.enum(["SALE", "RENT", "sale", "rent"]).optional(),
  isWon: z.boolean().optional(),
  isLost: z.boolean().optional(),
});

// POST /api/v1/agency/pipeline — managers add a working stage before the closing (won/lost)
// stages of the track (web rule: one entry/won/lost per track, locked).
export const POST = staffRoute(async (req, user) => {
  const b = await parseBody(req, schema);
  if (b.isWon || b.isLost) return fail(409, "stage_flags_locked", "مراحل الفوز والخسارة ثابتة لكل مسار");
  const track = trackFor(user, b.track ?? "SALE")!;
  const where = { agencyId: user.agencyId, track };
  const stages = await prisma.leadStage.findMany({ where, orderBy: { sort: "asc" } });
  const firstClosing = stages.find((s) => s.isWon || s.isLost);
  const sort = firstClosing ? firstClosing.sort : (stages.at(-1)?.sort ?? -1) + 1;
  const [, stage] = await prisma.$transaction([
    prisma.leadStage.updateMany({ where: { ...where, sort: { gte: sort } }, data: { sort: { increment: 1 } } }),
    prisma.leadStage.create({ data: { ...where, name: b.name, color: colorKey(b.color), sort } }),
  ]);
  return ok({ id: stage.id }, 201);
}, MANAGERS);
