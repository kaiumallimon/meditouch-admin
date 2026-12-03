import { NextRequest } from "next/server";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { OrdersService } from "@/modules/orders/orders.service";
import type { OrderStatus } from "@/modules/orders/orders.types";

const service = new OrdersService();

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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
