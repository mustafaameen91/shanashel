import { NextResponse, type NextRequest } from "next/server";

// Optimistic check only: no cookie -> login. Real authorization happens in requireAgency/requireAdmin.
export function proxy(req: NextRequest) {
  if (!req.cookies.has("shn_session")) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/app/:path*", "/admin/:path*"] };
