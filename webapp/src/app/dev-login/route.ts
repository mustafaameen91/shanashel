import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { createSession } from "@/lib/session";

// Dev-only shortcut for screenshots/testing: /dev-login?phone=07700000001&to=/app/leads
// Refuses in production builds.
export async function GET(req: NextRequest) {
  if (process.env.NODE_ENV === "production") return new NextResponse("Not found", { status: 404 });
  const raw = req.nextUrl.searchParams.get("phone") ?? "";
  const phone = "+964" + raw.replace(/^0/, "");
  const user = await prisma.user.findUnique({ where: { phone } });
  if (!user) return new NextResponse("No such user", { status: 404 });
  await createSession(user.id);
  const to = req.nextUrl.searchParams.get("to") ?? (user.role === "ADMIN" ? "/admin" : "/app");
  return NextResponse.redirect(new URL(to, req.url));
}
