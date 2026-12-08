// Global ⌘K search. Each result kind follows the same visibility rules as its own page:
// agents see only clients/leads they own and only their track; sales + projects for finance
// roles; listings for CRM roles. Every query is agency-scoped.
import type { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { allowedTracks, isAgent, isCrm, isFinance } from "@/lib/session";
import { fmtPhone } from "@/lib/format";
import { trackLabel } from "@/lib/labels";
import { apiAgencyUser, unauthorized } from "../_lib/auth";

export type SearchHit = { kind: "client" | "lead" | "sale" | "listing" | "project"; id: string; title: string; subtitle?: string; link: string };

export async function GET(req: NextRequest) {
  const user = await apiAgencyUser();
  if (!user) return unauthorized();
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return Response.json({ items: [] });

  const a = user.agencyId;
  const own = isAgent(user.role);
  const take = 5;
  const digits = q.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/\D/g, "").replace(/^(00964|964|0)/, "");
  const phone = digits.length >= 3 ? digits : null;
  const clientMatch: Prisma.ClientWhereInput = {
    OR: [{ name: { contains: q } }, ...(phone ? [{ phone: { contains: phone } }, { altPhone: { contains: phone } }] : [])],
  };
  const mine: Prisma.LeadWhereInput = own ? { agentId: user.id } : {};

  const [clients, leads, sales, listings, projects] = await Promise.all([
    prisma.client.findMany({
      where: { agencyId: a, ...clientMatch, ...(own ? { leads: { some: mine } } : {}) },
      select: { id: true, name: true, phone: true },
      orderBy: { createdAt: "desc" },
      take,
    }),
    isCrm(user.role)
      ? prisma.lead.findMany({
          where: { agencyId: a, ...mine, track: { in: allowedTracks(user.role) }, client: clientMatch },
          select: { id: true, track: true, client: { select: { name: true } }, stage: { select: { name: true } }, project: { select: { nameAr: true } } },
          orderBy: { createdAt: "desc" },
          take,
        })
      : [],
    isFinance(user.role)
      ? prisma.sale.findMany({
          where: { agencyId: a, OR: [{ refNo: { contains: q } }, { customer: clientMatch }] },
          select: { id: true, refNo: true, status: true, customer: { select: { name: true } }, project: { select: { nameAr: true } } },
          orderBy: { createdAt: "desc" },
          take,
        })
      : [],
    isCrm(user.role)
      ? prisma.listing.findMany({
          where: { agencyId: a, OR: [{ titleAr: { contains: q } }, { referenceCode: { contains: q } }, { districtAr: { contains: q } }] },
          select: { id: true, titleAr: true, referenceCode: true, districtAr: true },
          orderBy: { createdAt: "desc" },
          take,
        })
      : [],
    isFinance(user.role)
      ? prisma.project.findMany({
          where: { agencyId: a, OR: [{ nameAr: { contains: q } }, { developer: { name: { contains: q } } }] },
          select: { id: true, nameAr: true, developer: { select: { name: true } } },
          take,
        })
      : [],
  ]);

  const items: SearchHit[] = [
    ...clients.map((c) => ({ kind: "client" as const, id: c.id, title: c.name, subtitle: fmtPhone(c.phone), link: `/app/clients/${c.id}` })),
    ...leads.map((l) => ({
      kind: "lead" as const, id: l.id, title: l.client.name,
      subtitle: [trackLabel[l.track], l.stage.name, l.project?.nameAr].filter(Boolean).join(" · "),
      link: `/app/leads/${l.id}`,
    })),
    ...sales.map((s) => ({
      kind: "sale" as const, id: s.id, title: s.refNo ?? s.customer.name,
      subtitle: [s.refNo ? s.customer.name : null, s.project?.nameAr, s.status === "DRAFT" ? "مسودة" : null].filter(Boolean).join(" · "),
      link: `/app/sales/${s.id}`,
    })),
    ...listings.map((l) => ({ kind: "listing" as const, id: l.id, title: l.titleAr, subtitle: `${l.referenceCode} · ${l.districtAr}`, link: `/app/listings/${l.id}` })),
    ...projects.map((p) => ({ kind: "project" as const, id: p.id, title: p.nameAr, subtitle: p.developer.name, link: `/app/projects/${p.id}` })),
  ];
  return Response.json({ items }, { headers: { "cache-control": "no-store" } });
}
