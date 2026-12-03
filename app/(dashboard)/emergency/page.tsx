import { EmergenciesService } from "@/modules/emergencies/emergencies.service";
import { EmergenciesClient } from "@/components/admin/emergencies-client";

export const dynamic = "force-dynamic";

export default async function EmergencyPage() {
  let items = [] as Awaited<
    ReturnType<EmergenciesService["list"]>
  >["items"];
  try {
    const res = await new EmergenciesService().list();
    items = res.items;
  } catch {
    items = [];
  }

  return <EmergenciesClient initialItems={items} />;
}
