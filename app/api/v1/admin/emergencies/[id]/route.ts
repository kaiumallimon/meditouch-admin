import { NextRequest } from "next/server";
import { fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { EmergenciesService } from "@/modules/emergencies/emergencies.service";

const service = new EmergenciesService();

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireRole(req.headers, ROLES.ADMIN);
    const { id } = await context.params;
    const body = (await req.json()) as { status: "pending" | "done" };
    const updated = await service.updateStatus(id, body.status);
    return ok(updated);
  } catch (error) {
    return fail(error);
  }
}
