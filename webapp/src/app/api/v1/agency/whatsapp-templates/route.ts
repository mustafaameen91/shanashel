import { prisma } from "@/lib/db";
import { ok, staffRoute } from "@/lib/mobile-agency";

// GET /api/v1/agency/whatsapp-templates — the agency's templates; body supports {name} {phone}.
export const GET = staffRoute(async (_req, user) => {
  const rows = await prisma.whatsappTemplate.findMany({
    where: { agencyId: user.agencyId },
    orderBy: [{ sort: "asc" }, { name: "asc" }],
    select: { id: true, name: true, body: true, sort: true },
  });
  return ok(rows);
});
