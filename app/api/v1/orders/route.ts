import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { CheckoutService } from "@/modules/checkout/checkout.service";

const service = new CheckoutService();

export const GET = withAudit(
  { category: "operations", action: "user.orders.list", resourceType: "order" },
  async (req: NextRequest) => {
    try {
      const user = await requireRole(req.headers, ROLES.USER);
      const orders = await service.listUserOrders(user.userId);
      return ok({ orders });
    } catch (error) {
      return fail(error);
    }
  }
);
