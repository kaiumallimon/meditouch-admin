import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { AppError, fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { UsersService } from "@/modules/users/users.service";

const service = new UsersService();

export const PATCH = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "user",
    action: "users.update_status",
    resourceType: "user",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req, context) => {
    try {
      const actor = await requireAdminPermission(
        req.headers,
        ADMIN_PERMISSIONS.USERS_DELETE
      );
      const { id } = await context.params;
      const body = (await req.json()) as { suspended?: unknown };
      if (typeof body.suspended !== "boolean") {
        throw new AppError(400, "Invalid suspended flag", "VALIDATION_ERROR");
      }
      const updated = await service.setUserSuspended(
        id,
        actor.userId,
        body.suspended
      );
      return ok(updated);
    } catch (error) {
      return fail(error);
    }
  }
);

export const DELETE = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "user",
    action: "users.delete",
    resourceType: "user",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req, context) => {
    try {
      const actor = await requireAdminPermission(
        req.headers,
        ADMIN_PERMISSIONS.USERS_DELETE
      );
      const { id } = await context.params;
      await service.deleteAccount(id, actor.userId);
      return ok({ deleted: true });
    } catch (error) {
      return fail(error);
    }
  }
);
