import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { UsersService } from "@/modules/users/users.service";

const service = new UsersService();

export const PATCH = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "admin",
    action: "admins.role_update",
    resourceType: "admin",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req, context) => {
    try {
      const actor = await requireAdminPermission(
        req.headers,
        ADMIN_PERMISSIONS.ADMINS_WRITE
      );
      const { id } = await context.params;
      const body = await req.json();
      const updated = await service.updateAdminRole(id, actor.userId, body);
      return ok(updated);
    } catch (error) {
      return fail(error);
    }
  }
);

export const DELETE = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "admin",
    action: "admins.delete",
    resourceType: "admin",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req, context) => {
    try {
      const actor = await requireAdminPermission(
        req.headers,
        ADMIN_PERMISSIONS.ADMINS_DELETE
      );
      const { id } = await context.params;
      await service.deleteAccount(id, actor.userId);
      return ok({ deleted: true });
    } catch (error) {
      return fail(error);
    }
  }
);
