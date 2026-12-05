import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { CartService } from "@/modules/cart/cart.service";

const service = new CartService();

export const GET = withAudit(
  { category: "user", action: "cart.read", resourceType: "cart" },
  async (req: NextRequest) => {
    try {
      const user = await requireRole(req.headers, ROLES.USER);
      const cart = await service.getCart(user.userId);
      return ok(cart);
    } catch (error) {
      return fail(error);
    }
  }
);

export const DELETE = withAudit(
  { category: "user", action: "cart.clear", resourceType: "cart" },
  async (req: NextRequest) => {
    try {
      const user = await requireRole(req.headers, ROLES.USER);
      const cart = await service.clearCart(user.userId);
      return ok(cart);
    } catch (error) {
      return fail(error);
    }
  }
);
