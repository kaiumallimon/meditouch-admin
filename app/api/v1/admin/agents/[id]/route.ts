import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { AgentsService } from "@/modules/agents/agents.service";

const service = new AgentsService();

export const PATCH = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "operations",
    action: "agents.update",
    resourceType: "agent",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req, context) => {
    try {
      await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.AGENTS_WRITE);
      const { id } = await context.params;
      const body = await req.json();
      const updated = await service.update(id, body);
      return ok(updated);
    } catch (error) {
      return fail(error);
    }
  }
);

export const DELETE = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "operations",
    action: "agents.delete",
    resourceType: "agent",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req, context) => {
    try {
      await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.AGENTS_DELETE);
      const { id } = await context.params;
      await service.remove(id);
      return ok({ deleted: true });
    } catch (error) {
      return fail(error);
    }
  }
);
