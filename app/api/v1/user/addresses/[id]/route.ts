import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { AddressesService } from "@/modules/addresses/addresses.service";

const service = new AddressesService();

export const PATCH = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "user",
    action: "user.addresses.update",
    resourceType: "address",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req: NextRequest, context) => {
    try {
      const user = await requireRole(req.headers, ROLES.USER);
      const { id } = await context.params;
      const body = await req.json();
      const address = await service.update(user.userId, id, body);
      return ok({ address });
    } catch (error) {
      return fail(error);
    }
  }
);

export const DELETE = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "user",
    action: "user.addresses.delete",
    resourceType: "address",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req: NextRequest, context) => {
    try {
      const user = await requireRole(req.headers, ROLES.USER);
      const { id } = await context.params;
      await service.remove(user.userId, id);
      return ok({ deleted: true });
    } catch (error) {
      return fail(error);
    }
  }
);
