import { redirect } from "next/navigation";

// The team page became /app/people (staff + commission recipients in one list).
export default function TeamPage() {
  redirect("/app/people");
}
