import { prisma } from "@/lib/db";
import { fail } from "@/lib/mobile";
import { ok, originOf } from "@/lib/mobile-serializers";
import { DEVELOPER_WHERE, developerSelect, toDeveloper, toProject } from "../_shared";

/**
 * GET /developers/:id: profile + `projectList` + `properties`. Listings have no developer
 * link in the schema, so `properties` is empty; the inventory lives under each project.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await prisma.developer.findFirst({ where: { id, ...DEVELOPER_WHERE }, select: developerSelect });
  if (!d) return fail(404, "developer_not_found");
  const origin = originOf(req);
  // phone: the developer company's own sales line (a business, not an agent), null when unset.
  return ok({ ...toDeveloper(d, origin), phone: d.phone ?? null, projectList: d.projects.map((p) => toProject(p, origin)), properties: [] });
}
