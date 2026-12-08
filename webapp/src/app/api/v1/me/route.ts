import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { ok, requireMobile } from "@/lib/mobile-serializers";

/**
 * DELETE /me: permanently delete the signed-in SEEKER. Staff are managed by their agency.
 * Favourites/enquiries/alerts/notifications cascade; the agency's Client records stay (their CRM data).
 */
export async function DELETE(req: Request) {
  const user = await requireMobile(req);
  if (user instanceof Response) return user;
  if (user.role !== "SEEKER") return fail(409, "manage_via_organization");
  await prisma.user.delete({ where: { id: user.id } });
  return ok({ ok: true });
}
