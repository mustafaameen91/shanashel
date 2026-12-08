import { ok, requireMobile } from "@/lib/mobile-serializers";
import { favouriteIds } from "./_ids";

/** GET /me/favourites → listing ids, newest first. */
export async function GET(req: Request) {
  const user = await requireMobile(req);
  if (user instanceof Response) return user;
  return ok(await favouriteIds(user.id));
}
