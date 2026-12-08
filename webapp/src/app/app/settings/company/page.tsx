import { requireAgency, MANAGERS } from "@/lib/session";
import { CompanySection } from "../sections";

export default async function CompanySettings() {
  const user = await requireAgency(MANAGERS);
  return <CompanySection agency={user.agency} canEdit={user.role === "AGENCY_OWNER"} />;
}
