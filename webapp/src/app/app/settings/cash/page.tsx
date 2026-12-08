import { requireAgency, MANAGERS } from "@/lib/session";
import { CashTab } from "../sections";

export default async function CashSettings() {
  const user = await requireAgency(MANAGERS);
  return <CashTab agencyId={user.agencyId} />;
}
