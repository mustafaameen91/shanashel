import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Role } from "@prisma/client";
import { prisma } from "./db";

const COOKIE = "shn_session";
const key = new TextEncoder().encode(process.env.SESSION_SECRET);

export async function createSession(userId: string) {
  const token = await new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(key);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

/** The signed-in user, fresh from the DB so a suspended account loses access at once. */
export const currentUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key);
    const user = await prisma.user.findUnique({
      where: { id: String(payload.sub) },
      include: { agency: true },
    });
    if (!user || !user.isActive) return null;
    return user;
  } catch {
    return null;
  }
});

export type SessionUser = NonNullable<Awaited<ReturnType<typeof currentUser>>>;
export type AgencyUser = SessionUser & {
  agencyId: string;
  agency: NonNullable<SessionUser["agency"]>;
};

export const AGENCY_ROLES: Role[] = ["AGENCY_OWNER", "MANAGER", "ACCOUNTANT", "AGENT", "RENTAL_AGENT"];
/** Field agents only see their own leads/deals/viewings. AGENT works the SALE track, RENTAL_AGENT the RENT track. */
export const AGENT_ROLES: Role[] = ["AGENT", "RENTAL_AGENT"];
export const MANAGERS: Role[] = ["AGENCY_OWNER", "MANAGER"];
export const FINANCE: Role[] = ["AGENCY_OWNER", "MANAGER", "ACCOUNTANT"];
export const CRM: Role[] = ["AGENCY_OWNER", "MANAGER", "AGENT", "RENTAL_AGENT"];

/** Guard for agency pages AND server actions. Every query must then filter by user.agencyId. */
export async function requireAgency(roles: Role[] = AGENCY_ROLES): Promise<AgencyUser> {
  const user = await currentUser();
  if (!user || !user.agencyId || !user.agency) redirect("/login");
  if (user.agency.status === "SUSPENDED") redirect("/login?e=suspended");
  if (user.agency.status === "DRAFT") redirect("/apply"); // application not submitted yet
  if (!roles.includes(user.role)) redirect("/app?e=forbidden");
  return user as AgencyUser;
}

export async function requireAdmin() {
  const user = await currentUser();
  if (!user || user.role !== "ADMIN") redirect("/login");
  return user;
}

export const isManager = (r: Role) => MANAGERS.includes(r);
export const isFinance = (r: Role) => FINANCE.includes(r);
export const isCrm = (r: Role) => CRM.includes(r);
export const isAgent = (r: Role) => AGENT_ROLES.includes(r);
/** Tracks a role may work: agents are limited to their track, managers/owners see both. */
export const allowedTracks = (r: Role): ("SALE" | "RENT")[] => (r === "AGENT" ? ["SALE"] : r === "RENTAL_AGENT" ? ["RENT"] : ["SALE", "RENT"]);
