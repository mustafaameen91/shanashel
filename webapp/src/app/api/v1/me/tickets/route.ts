import { z } from "zod";
import { prisma } from "@/lib/db";
import { body, fail } from "@/lib/mobile";
import { ok, requireMobile } from "@/lib/mobile-serializers";

/** GET /me/tickets: tickets raised from this phone (SupportTicket has no user link). */
export async function GET(req: Request) {
  const user = await requireMobile(req);
  if (user instanceof Response) return user;
  if (!user.phone) return ok([]);
  const rows = await prisma.supportTicket.findMany({ where: { fromPhone: user.phone }, orderBy: { createdAt: "desc" }, take: 100 });
  return ok(
    rows.map((t) => ({ id: t.id, kind: t.kind, subject: t.subject, body: t.body, status: t.status.toLowerCase(), adminNote: t.adminNote, createdAtMillis: t.createdAt.getTime() })),
  );
}

const schema = z.object({
  kind: z.enum(["report_listing", "complaint", "support"]),
  subject: z.string().trim().min(2).max(140),
  body: z.string().trim().min(2).max(2000),
  targetType: z.enum(["listing", "agency"]).optional(),
  targetId: z.string().max(40).optional(),
});

/** POST /me/tickets: support request / complaint / listing report → admin inbox. */
export async function POST(req: Request) {
  const user = await requireMobile(req);
  if (user instanceof Response) return user;
  const parsed = schema.safeParse(await body(req));
  if (!parsed.success) return fail(400, "invalid_body");
  if (!user.phone) return fail(409, "phone_required");
  const t = await prisma.supportTicket.create({ data: { ...parsed.data, fromName: user.name || "مستخدم التطبيق", fromPhone: user.phone } });
  return ok({ id: t.id }); // 200: see viewings POST
}
