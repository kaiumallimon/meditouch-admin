import { NursesService } from "@/modules/nurses/nurses.service";
import { NursesClient } from "@/components/admin/nurses-client";

export const dynamic = "force-dynamic";

export default async function NursesPage() {
  let items = [] as Awaited<ReturnType<NursesService["list"]>>;
  try {
    items = await new NursesService().list();
  } catch {
    items = [];
  }

  return <NursesClient initialItems={items} />;
}
