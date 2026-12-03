import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { EmergenciesService } from "@/modules/emergencies/emergencies.service";

const service = new EmergenciesService();

export const PATCH = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "operations",
    action: "emergencies.update_status",
    resourceType: "emergency",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req, context) => {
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
);
