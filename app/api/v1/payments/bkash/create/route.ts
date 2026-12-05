import { NextRequest } from "next/server";
import { z } from "zod";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { deliveryTypeSchema } from "@/modules/checkout/checkout.service";
import { BkashService } from "@/modules/payments/bkash.service";

const createBkashSchema = z.object({
  addressId: z.string().trim().min(1),
  deliveryType: deliveryTypeSchema,
});

const service = new BkashService();

export const POST = withAudit(
  { category: "operations", action: "payments.bkash.create", resourceType: "payment" },
  async (req: NextRequest) => {
    try {
      const user = await requireRole(req.headers, ROLES.USER);
      const body = createBkashSchema.parse(await req.json());
      const origin = req.nextUrl.origin;
      const callbackUrl = `${origin}/api/v1/payments/bkash/callback`;

      const session = await service.createPayment({
        userId: user.userId,
        addressId: body.addressId,
        deliveryType: body.deliveryType,
        callbackUrl,
      });

      return ok(session);
    } catch (error) {
      return fail(error);
    }
  }
);
