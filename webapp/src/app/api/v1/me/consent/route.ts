import { z } from "zod";
import { prisma } from "@/lib/db";
import { body, fail } from "@/lib/mobile";
import { ok, requireMobile } from "@/lib/mobile-serializers";

/** GET /me/consent: current terms/privacy versions vs what the user accepted. */
export async function GET(req: Request) {
  const user = await requireMobile(req);
  if (user instanceof Response) return user;
  const docs = await prisma.legalDoc.findMany({ where: { slug: { in: ["terms", "privacy"] } }, select: { slug: true, version: true } });
  const one = (slug: string, accepted: number | null) => {
    const version = docs.find((d) => d.slug === slug)?.version ?? null;
    return { version, acceptedVersion: accepted, needsConsent: version != null && accepted !== version };
  };
  return ok({ terms: one("terms", user.acceptedTermsVersion), privacy: one("privacy", user.acceptedPrivacyVersion) });
}

const schema = z.object({ slug: z.enum(["terms", "privacy"]) });

/** POST /me/consent { slug }: accept the doc's CURRENT version. */
export async function POST(req: Request) {
  const user = await requireMobile(req);
  if (user instanceof Response) return user;
  const parsed = schema.safeParse(await body(req));
  if (!parsed.success) return fail(400, "invalid_body");
  const doc = await prisma.legalDoc.findUnique({ where: { slug: parsed.data.slug }, select: { version: true } });
  if (!doc) return fail(404, "doc_not_found");
  await prisma.user.update({
    where: { id: user.id },
    data: parsed.data.slug === "terms" ? { acceptedTermsVersion: doc.version } : { acceptedPrivacyVersion: doc.version },
  });
  return ok({ ok: true, version: doc.version });
}
