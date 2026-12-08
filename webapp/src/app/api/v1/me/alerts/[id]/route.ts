import { prisma } from "@/lib/db";
import { ok, requireMobile } from "@/lib/mobile-serializers";

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireMobile(req);
  if (user instanceof Response) return user;
  const { id } = await params;
  await prisma.savedAlert.deleteMany({ where: { id, userId: user.id } });
  return ok({ ok: true });
}
