import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { CheckoutService } from "@/modules/checkout/checkout.service";

const service = new CheckoutService();

export const GET = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "operations",
    action: "user.orders.read",
    resourceType: "order",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req: NextRequest, context) => {
    try {
      const user = await requireRole(req.headers, ROLES.USER);
      const { id } = await context.params;
      const order = await service.getUserOrderById(user.userId, id);
      return ok({ order });
    } catch (error) {
      return fail(error);
    }
  }
);
