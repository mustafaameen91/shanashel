// Web push subscriptions, one row per device (browser endpoint).
//   GET    /api/push   { enabled, key }            VAPID public key
//   POST   /api/push   { endpoint, keys }          subscribe this device
//   DELETE /api/push   { endpoint }                unsubscribe this device
import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiAgencyUser, unauthorized } from "../_lib/auth";

const enabled = () => Boolean(process.env.VAPID_PUBLIC && process.env.VAPID_PRIVATE);

const subSchema = z.object({
  endpoint: z.url().max(768),
  keys: z.object({ p256dh: z.string().min(1).max(190), auth: z.string().min(1).max(190) }),
});

export async function GET() {
  if (!(await apiAgencyUser())) return unauthorized();
  return Response.json({ enabled: enabled(), key: enabled() ? process.env.VAPID_PUBLIC : null });
}

export async function POST(req: Request) {
  const user = await apiAgencyUser();
  if (!user) return unauthorized();
  if (!enabled()) return Response.json({ error: "push_disabled" }, { status: 400 });
  const b = subSchema.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: "bad_subscription" }, { status: 400 });
  const data = { userId: user.id, p256dh: b.data.keys.p256dh, auth: b.data.keys.auth };
  // The endpoint is the device: re-subscribing, or another user signing in on the same browser, moves it.
  await prisma.pushSubscription.upsert({ where: { endpoint: b.data.endpoint }, create: { endpoint: b.data.endpoint, ...data }, update: data });
  return Response.json({ ok: true }, { status: 201 });
}

export async function DELETE(req: Request) {
  const user = await apiAgencyUser();
  if (!user) return unauthorized();
  const b = z.object({ endpoint: z.string().max(768) }).safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: "bad_request" }, { status: 400 });
  await prisma.pushSubscription.deleteMany({ where: { endpoint: b.data.endpoint, userId: user.id } });
  return Response.json({ ok: true });
}
