import { redirect } from "next/navigation";
import { requireAgency, allowedTracks, CRM } from "@/lib/session";
import { trackSlug } from "@/lib/pipeline";

export default async function PipelineIndex() {
  const user = await requireAgency(CRM);
  redirect(`/app/pipeline/${trackSlug(allowedTracks(user.role)[0])}`);
}
