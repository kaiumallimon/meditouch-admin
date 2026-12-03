import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { OrdersService } from "@/modules/orders/orders.service";
import type { OrderStatus } from "@/modules/orders/orders.types";

const service = new OrdersService();

export const PATCH = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "operations",
    action: "orders.update_status",
    resourceType: "order",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req, context) => {
    try {
      await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.ORDERS_WRITE);
      const { id } = await context.params;
      const body = (await req.json()) as { orderStatus: OrderStatus };
      const updated = await service.updateStatus(id, body.orderStatus);
      return ok(updated);
    } catch (error) {
      return fail(error);
    }
  }
);
