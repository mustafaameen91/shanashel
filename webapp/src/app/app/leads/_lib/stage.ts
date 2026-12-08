import "server-only";
import { isAgent, type AgencyUser } from "@/lib/session";

/** Tenancy + agent ownership + track filter for any lead query or update. Stage moves go through moveLeadToStage (@/lib/pipeline). */
export const leadScope = (user: AgencyUser) => ({
  agencyId: user.agencyId,
  ...(isAgent(user.role) ? { agentId: user.id, track: user.role === "AGENT" ? ("SALE" as const) : ("RENT" as const) } : {}),
});
