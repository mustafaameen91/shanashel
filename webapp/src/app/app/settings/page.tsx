import { redirect } from "next/navigation";

const legacy: Record<string, string> = { stages: "pipeline", cash: "cash" };

export default async function SettingsIndex({ searchParams }: PageProps<"/app/settings">) {
  const { tab } = await searchParams;
  redirect(`/app/settings/${legacy[String(tab)] ?? "company"}`);
}
