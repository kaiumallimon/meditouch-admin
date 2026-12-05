import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { CartService } from "@/modules/cart/cart.service";

const service = new CartService();

export const POST = withAudit(
  { category: "user", action: "cart.item.add", resourceType: "cart" },
  async (req: NextRequest) => {
    try {
      const user = await requireRole(req.headers, ROLES.USER);
      const body = await req.json();
      const idempotencyKey = req.headers.get("idempotency-key");
      const cart = await service.addItem(user.userId, body, idempotencyKey);
      return ok(cart);
    } catch (error) {
      return fail(error);
    }
  }
);

export const PATCH = withAudit(
  { category: "user", action: "cart.item.update", resourceType: "cart" },
  async (req: NextRequest) => {
    try {
      const user = await requireRole(req.headers, ROLES.USER);
      const body = await req.json();
      const cart = await service.updateItemQuantity(user.userId, body);
      return ok(cart);
    } catch (error) {
      return fail(error);
    }
  }
);

export const DELETE = withAudit(
  { category: "user", action: "cart.item.remove", resourceType: "cart" },
  async (req: NextRequest) => {
    try {
      const user = await requireRole(req.headers, ROLES.USER);
      const body = await req.json();
      const cart = await service.removeItem(user.userId, body);
      return ok(cart);
    } catch (error) {
      return fail(error);
    }
  }
);
