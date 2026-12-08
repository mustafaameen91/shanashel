import { z } from "zod";
import { prisma } from "@/lib/db";
import { body, fail } from "@/lib/mobile";
import { ok, requireMobile } from "@/lib/mobile-serializers";
import { FREQS, freqFromApi, toApi, TYPES, typeFromApi } from "./_map";

export async function GET(req: Request) {
  const user = await requireMobile(req);
  if (user instanceof Response) return user;
  const rows = await prisma.savedAlert.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } });
  return ok(rows.map(toApi));
}

const schema = z.object({
  type: z.enum(TYPES),
  targetId: z.string().max(40),
  targetName: z.string().min(1).max(190),
  targetImage: z.string().max(2000).nullable().optional(),
  frequency: z.enum(FREQS),
});

export async function POST(req: Request) {
  const user = await requireMobile(req);
  if (user instanceof Response) return user;
  const parsed = schema.safeParse(await body(req));
  if (!parsed.success) return fail(400, "invalid_body");
  const b = parsed.data;
  const a = await prisma.savedAlert.create({
    data: { userId: user.id, type: typeFromApi(b.type), targetId: b.targetId, targetName: b.targetName, targetImage: b.targetImage ?? null, frequency: freqFromApi[b.frequency] },
  });
  return ok(toApi(a));
}
