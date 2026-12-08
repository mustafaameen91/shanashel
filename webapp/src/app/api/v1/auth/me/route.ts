import { json } from "@/lib/mobile";
import { requireMobile, toUser } from "@/lib/mobile-serializers";

/** GET /auth/me (Bearer) → { data: user }. */
export async function GET(req: Request) {
  const user = await requireMobile(req);
  if (user instanceof Response) return user;
  return json({ data: toUser(user) });
}
