import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { AppError, fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import {
  ADMIN_PERMISSIONS,
  getPermissionsForAdminRole,
} from "@/core/rbac/permissions";
import { AuditService } from "@/modules/audit/audit.service";

const service = new AuditService();

export const GET = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "security",
    action: "audit.read",
    resourceType: "audit_log",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req: NextRequest, context) => {
    try {
      const actor = await requireAdminPermission(
        req.headers,
        ADMIN_PERMISSIONS.ADMINS_READ
      );
      const { id } = await context.params;
      const perms = actor.adminRole
        ? getPermissionsForAdminRole(actor.adminRole)
        : [];
      const item = await service.getById(id, perms);
      if (!item) {
        throw new AppError(404, "Audit log entry not found", "NOT_FOUND");
      }
      return ok(item);
    } catch (error) {
      return fail(error);
    }
  }
);
