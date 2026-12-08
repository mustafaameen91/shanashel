import { requireAgency, FINANCE } from "@/lib/session";
import { EntriesView, type EntriesSearch } from "../EntriesView";

export default async function Page({ searchParams }: { searchParams: Promise<EntriesSearch> }) {
  const user = await requireAgency(FINANCE);
  return <EntriesView user={user} direction="OUT" sp={await searchParams} />;
}
