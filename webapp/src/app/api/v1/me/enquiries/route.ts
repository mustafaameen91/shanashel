import type { Enquiry } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { body, fail } from "@/lib/mobile";
import { CHANNELS, channelFromApi, ok, requireMobile, routeEnquiry } from "@/lib/mobile-serializers";

const toApi = (e: Enquiry) => ({ id: e.id, listingId: e.listingId, channel: e.channel.toLowerCase(), createdAtMillis: e.createdAt.getTime() });

/** GET /me/enquiries: contact history, newest first. */
export async function GET(req: Request) {
  const user = await requireMobile(req);
  if (user instanceof Response) return user;
  const rows = await prisma.enquiry.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 200 });
  return ok(rows.map(toApi));
}

const schema = z.object({ listingId: z.string().max(40), channel: z.enum(CHANNELS) });

/** POST /me/enquiries { listingId, channel }: record the contact and route it to the agency as a lead (deduped 24h). */
export async function POST(req: Request) {
  const user = await requireMobile(req);
  if (user instanceof Response) return user;
  const parsed = schema.safeParse(await body(req));
  if (!parsed.success) return fail(400, "invalid_body");
  const channel = channelFromApi(parsed.data.channel);
  // The history entry is kept even if the listing has since gone off-market (no lead then).
  await routeEnquiry(parsed.data.listingId, channel, user.phone, user.name);
  const e = await prisma.enquiry.create({ data: { userId: user.id, listingId: parsed.data.listingId, channel } });
  return ok(toApi(e));
}
