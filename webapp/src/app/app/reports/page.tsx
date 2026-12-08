import { redirect } from "next/navigation";
import { requireAgency, FINANCE, isManager } from "@/lib/session";

export default async function ReportsIndex() {
  const user = await requireAgency(FINANCE);
  redirect(isManager(user.role) ? "/app/reports/team" : "/app/reports/general");
}
