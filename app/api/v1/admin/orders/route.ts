import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { OrdersService } from "@/modules/orders/orders.service";
import type { OrderStatus } from "@/modules/orders/orders.types";

const service = new OrdersService();

export const GET = withAudit(
  { category: "operations", action: "orders.list", resourceType: "order" },
  async (req: NextRequest) => {
    try {
      await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.ORDERS_READ);
      const statusParam = req.nextUrl.searchParams.get("status");
      const status: OrderStatus | undefined =
        statusParam === "Pending" || statusParam === "Delivered"
          ? statusParam
          : undefined;
      const search = req.nextUrl.searchParams.get("q") || undefined;
      const items = await service.list(status, search);
      return ok(items);
    } catch (error) {
      return fail(error);
    }
  }
);
