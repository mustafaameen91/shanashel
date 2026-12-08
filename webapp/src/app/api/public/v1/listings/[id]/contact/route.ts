import { z } from "zod";
import { prisma } from "@/lib/db";
import { body, fail, mobileUser } from "@/lib/mobile";
import { CHANNELS, channelFromApi, ok, routeEnquiry } from "@/lib/mobile-serializers";

const schema = z.object({ channel: z.enum(CHANNELS), seekerPhone: z.string().max(20).nullable().optional() });

/**
 * POST /listings/:id/contact: a buyer tapped call / WhatsApp / message. Anonymous-friendly;
 * with a callback number (signed-in phone or seekerPhone) it becomes a CRM lead for the agency.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsed = schema.safeParse(await body(req));
  if (!parsed.success) return fail(400, "invalid_body");
  const user = await mobileUser(req);
  const channel = channelFromApi(parsed.data.channel);
  const r = await routeEnquiry(id, channel, user?.phone ?? parsed.data.seekerPhone, user?.name);
  if (!r) return fail(404, "listing_not_found");
  if (user) await prisma.enquiry.create({ data: { userId: user.id, listingId: id, channel } });
  return ok({ ok: true, phone: r.phone, whatsapp: r.whatsapp }, 201);
}
