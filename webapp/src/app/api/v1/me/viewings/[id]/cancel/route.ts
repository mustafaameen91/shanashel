import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { ok, requireMobile, seekerViewingsWhere } from "@/lib/mobile-serializers";

/** POST /me/viewings/:id/cancel: the seeker cancels a pending viewing. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireMobile(req);
  if (user instanceof Response) return user;
  const { id } = await params;
  const v = await prisma.viewing.findFirst({ where: { id, ...seekerViewingsWhere(user.phone) }, select: { id: true, status: true } });
  if (!v) return fail(404, "viewing_not_found");
  if (["COMPLETED", "NO_SHOW", "CANCELLED", "REJECTED"].includes(v.status)) return fail(409, "not_cancellable");
  await prisma.viewing.update({ where: { id: v.id }, data: { status: "CANCELLED", agencyNote: "ألغاها العميل من التطبيق" } });
  return ok({ ok: true });
}
