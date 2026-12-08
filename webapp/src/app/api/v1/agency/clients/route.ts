import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { isAgent } from "@/lib/session";
import { ok, staffRoute } from "@/lib/mobile-agency";

const PAGE = 25;

// GET /api/v1/agency/clients[?q=][&page=1] — search name/phone/altPhone/email. Agents: clients they have a lead with.
export const GET = staffRoute(async (req, user) => {
  const sp = new URL(req.url).searchParams;
  const q = (sp.get("q") ?? "").trim().slice(0, 80);
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const where: Prisma.ClientWhereInput = {
    agencyId: user.agencyId,
    ...(isAgent(user.role) ? { leads: { some: { agentId: user.id } } } : {}),
    ...(q ? { OR: [{ name: { contains: q } }, { phone: { contains: q.replace(/^0/, "") } }, { altPhone: { contains: q } }, { email: { contains: q } }] } : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.client.count({ where }),
    prisma.client.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: { tags: { select: { id: true, name: true, color: true } }, _count: { select: { leads: true } } },
    }),
  ]);
  return ok({
    page,
    pageSize: PAGE,
    total,
    items: rows.map((c) => ({ id: c.id, name: c.name, phone: c.phone, altPhone: c.altPhone, email: c.email, tags: c.tags, leadsCount: c._count.leads, createdAtMillis: c.createdAt.getTime() })),
  });
});
