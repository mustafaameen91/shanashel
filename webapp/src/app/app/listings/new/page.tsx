import { requireAgency, CRM } from "@/lib/session";
import { PageHeader } from "@/components/ui";
import { ListingForm } from "../ListingForm";
import { createListing } from "../actions";

export default async function NewListingPage() {
  await requireAgency(CRM);
  return (
    <>
      <PageHeader
        title="إعلان جديد"
        description="يُحفظ الإعلان ويُرسل لمراجعة شناشيل، ثم يظهر للباحثين بعد الموافقة."
        back={{ href: "/app/listings", label: "الإعلانات" }}
      />
      <ListingForm action={createListing} submitLabel="حفظ وإرسال للمراجعة" />
    </>
  );
}
