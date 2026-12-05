import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { created, fail } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import {
  checkoutInputSchema,
  CheckoutService,
} from "@/modules/checkout/checkout.service";

const service = new CheckoutService();

export const POST = withAudit(
  { category: "operations", action: "checkout.cod.create", resourceType: "order" },
  async (req: NextRequest) => {
    try {
      const user = await requireRole(req.headers, ROLES.USER);
      const body = checkoutInputSchema.parse(await req.json());
      const idempotencyKey = req.headers.get("idempotency-key");

      const order = await service.createOrderFromCart({
        userId: user.userId,
        userEmail: user.email,
        userName: user.name,
        addressId: body.addressId,
        deliveryType: body.deliveryType,
        paymentMethodLabel: "Cash on Delivery",
        paymentStatus: "Unpaid",
        idempotencyKey,
      });

      return created({ order });
    } catch (error) {
      return fail(error);
    }
  }
);
