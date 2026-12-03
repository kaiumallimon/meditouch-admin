import { AgentsService } from "@/modules/agents/agents.service";
import { AgentsClient } from "@/components/admin/agents-client";

export const dynamic = "force-dynamic";

export default async function AgentsPage() {
  let items = [] as Awaited<ReturnType<AgentsService["list"]>>;
  try {
    items = await new AgentsService().list();
  } catch {
    items = [];
  }

  return <AgentsClient initialItems={items} />;
}
