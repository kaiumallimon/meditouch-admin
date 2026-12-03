import { EmergencyDoctorsService } from "@/modules/emergency-doctors/emergency-doctors.service";
import { EmergencyDoctorsClient } from "@/components/admin/emergency-doctors-client";

export const dynamic = "force-dynamic";

export default async function EmergencyDoctorsPage() {
  let items = [] as Awaited<ReturnType<EmergencyDoctorsService["list"]>>;
  try {
    items = await new EmergencyDoctorsService().list();
  } catch {
    items = [];
  }

  return <EmergencyDoctorsClient initialItems={items} />;
}
