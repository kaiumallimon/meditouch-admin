import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { NursesService } from "@/modules/nurses/nurses.service";

const service = new NursesService();

export const GET = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "operations",
    action: "nurses.read",
    resourceType: "nurse",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req, context) => {
    try {
      await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.NURSES_READ);
      const { id } = await context.params;
      const nurse = await service.getNurse(id);
      return ok(nurse);
    } catch (error) {
      return fail(error);
    }
  }
);

export const PATCH = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "operations",
    action: "nurses.update",
    resourceType: "nurse",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req, context) => {
    try {
      await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.NURSES_WRITE);
      const { id } = await context.params;
      const body = (await req.json()) as Record<string, unknown>;

      if (body.status === "active" || body.status === "suspended") {
        const updated = await service.setNurseStatus(id, {
          status: body.status,
        });
        return ok(updated);
      }

      if ("name" in body || "email" in body || "phone" in body || "district" in body || "charge" in body) {
        const updated = await service.updateNurseIdentity(id, body);
        return ok(updated);
      }

      const updated = await service.updateNurse(id, body);
      return ok(updated);
    } catch (error) {
      return fail(error);
    }
  }
);

export const DELETE = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "operations",
    action: "nurses.delete",
    resourceType: "nurse",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req, context) => {
    try {
      await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.NURSES_DELETE);
      const { id } = await context.params;
      await service.deleteNurse(id);
      return ok({ deleted: true });
    } catch (error) {
      return fail(error);
    }
  }
);
