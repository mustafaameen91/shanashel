import { requireAgency, MANAGERS } from "@/lib/session";
import { ensureDefaultStages } from "@/lib/pipeline";
import { Tabs } from "@/components/ui";
import { StagesTab } from "../sections";

export default async function PipelineSettings({ searchParams }: PageProps<"/app/settings/pipeline">) {
  const user = await requireAgency(MANAGERS);
  const { track: t } = await searchParams;
  const track = t === "rent" ? "RENT" : "SALE";
  await ensureDefaultStages(user.agencyId);
  return (
    <>
      <Tabs
        active={track}
        items={[
          { key: "SALE", label: "مسار البيع", href: "/app/settings/pipeline?track=sale" },
          { key: "RENT", label: "مسار الإيجار", href: "/app/settings/pipeline?track=rent" },
        ]}
      />
      <StagesTab agencyId={user.agencyId} track={track} />
    </>
  );
}
