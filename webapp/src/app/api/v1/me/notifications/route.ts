import type { ViewingStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ok, PUBLIC_LISTING, requireMobile, seekerViewingsWhere } from "@/lib/mobile-serializers";

// shortcut: derived on read (no seeker notification table, no push); timestamps are the
// best the schema has (Viewing/SupportTicket carry no updatedAt). Add a table when push lands.
const DAY = 86_400_000;
const VIEWING_TITLE: Partial<Record<ViewingStatus, string>> = {
  CONFIRMED: "تم تأكيد معاينتك",
  RESCHEDULED: "اقترح المكتب موعداً آخر للمعاينة",
  REJECTED: "تعذّر قبول طلب المعاينة",
  COMPLETED: "اكتملت المعاينة",
  CANCELLED: "أُلغيت المعاينة",
};

/** GET /me/notifications: viewing updates, price drops on favourites, support replies (last 30 days). */
export async function GET(req: Request) {
  const user = await requireMobile(req);
  if (user instanceof Response) return user;
  const since = new Date(Date.now() - 30 * DAY);
  const [viewings, favs, tickets] = await Promise.all([
    prisma.viewing.findMany({
      where: { ...seekerViewingsWhere(user.phone), status: { in: Object.keys(VIEWING_TITLE) as ViewingStatus[] }, createdAt: { gt: since } },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: { id: true, status: true, agencyNote: true, createdAt: true, listing: { select: { titleAr: true } } },
    }),
    prisma.favourite.findMany({ where: { userId: user.id }, select: { listingId: true } }),
    user.phone
      ? prisma.supportTicket.findMany({ where: { fromPhone: user.phone, adminNote: { not: null }, createdAt: { gt: since } }, orderBy: { createdAt: "desc" }, take: 20 })
      : Promise.resolve([]),
  ]);
  const drops = favs.length
    ? await prisma.listing.findMany({
        where: { ...PUBLIC_LISTING, id: { in: favs.map((f) => f.listingId) }, priceChangedAt: { gt: since }, previousPrice: { not: null } },
        select: { id: true, titleAr: true, priceAmount: true, previousPrice: true, priceChangedAt: true },
      })
    : [];

  const items = [
    ...viewings.map((v) => ({
      id: `viewing:${v.id}:${v.status}`,
      kind: "viewing",
      title: VIEWING_TITLE[v.status]!,
      body: v.agencyNote ? `${v.listing.titleAr}: ${v.agencyNote}` : v.listing.titleAr,
      atMillis: v.createdAt.getTime(),
      target: { type: "viewing", id: v.id },
    })),
    ...drops
      .filter((l) => l.previousPrice! > l.priceAmount)
      .map((l) => ({
        id: `price:${l.id}:${l.priceChangedAt!.getTime()}`,
        kind: "priceDrop",
        title: "انخفض سعر عقار محفوظ",
        body: l.titleAr,
        atMillis: l.priceChangedAt!.getTime(),
        target: { type: "listing", id: l.id },
      })),
    ...tickets.map((t) => ({
      id: `ticket:${t.id}:${t.status}`,
      kind: "system",
      title: `ردّ الدعم: ${t.subject}`,
      body: t.adminNote!,
      atMillis: t.createdAt.getTime(),
      target: { type: "ticket", id: t.id },
    })),
  ].sort((a, b) => b.atMillis - a.atMillis);
  return ok(items);
}
