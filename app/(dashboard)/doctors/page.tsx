import { DoctorsService } from "@/modules/doctors/doctors.service";
import { DoctorsClient } from "@/components/admin/doctors-client";

export const dynamic = "force-dynamic";

export default async function DoctorsPage() {
  let doctors = [] as Awaited<ReturnType<DoctorsService["listDoctors"]>>;
  try {
    doctors = await new DoctorsService().listDoctors();
  } catch {
    doctors = [];
  }

  return <DoctorsClient initialDoctors={doctors} />;
}
