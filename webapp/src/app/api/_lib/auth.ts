import { currentUser, AGENCY_ROLES, type AgencyUser } from "@/lib/session";

/** Route handlers can't redirect a fetch(): signed-in agency user, or null -> 401. */
export async function apiAgencyUser(): Promise<AgencyUser | null> {
  const u = await currentUser();
  if (!u?.agencyId || !u.agency || u.agency.status === "SUSPENDED" || !AGENCY_ROLES.includes(u.role)) return null;
  return u as AgencyUser;
}

export const unauthorized = () => Response.json({ error: "unauthorized" }, { status: 401 });
