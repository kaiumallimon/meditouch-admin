import { NextRequest } from "next/server";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { EmergenciesService } from "@/modules/emergencies/emergencies.service";

const service = new EmergenciesService();

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminPermission(
      req.headers,
      ADMIN_PERMISSIONS.EMERGENCIES_WRITE
    );
    const { id } = await context.params;
    const body = (await req.json()) as { status: "pending" | "done" };
    const updated = await service.updateStatus(id, body.status);
    return ok(updated);
  } catch (error) {
    return fail(error);
  }
}
