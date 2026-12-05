import { NextRequest } from "next/server";
import { z } from "zod";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { BkashService } from "@/modules/payments/bkash.service";

const executeBkashSchema = z.object({
  paymentID: z.string().trim().min(1, "paymentID is required"),
});

const service = new BkashService();

export const POST = withAudit(
  { category: "operations", action: "payments.bkash.execute", resourceType: "payment" },
  async (req: NextRequest) => {
    try {
      const user = await requireRole(req.headers, ROLES.USER);
      const body = executeBkashSchema.parse(await req.json());
      const order = await service.executePayment({
        userId: user.userId,
        userEmail: user.email,
        userName: user.name,
        paymentID: body.paymentID,
      });

      return ok({ order });
    } catch (error) {
      return fail(error);
    }
  }
);
