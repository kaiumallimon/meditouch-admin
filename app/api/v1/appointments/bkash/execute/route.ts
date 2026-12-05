import { NextRequest } from "next/server";
import { z } from "zod";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { BkashService } from "@/modules/payments/bkash.service";

const executeSchema = z.object({
  paymentID: z.string().trim().min(1),
});

const service = new BkashService();

export const POST = withAudit(
  {
    category: "operations",
    action: "appointments.bkash.execute",
    resourceType: "appointment",
  },
  async (req: NextRequest) => {
    try {
      const user = await requireRole(req.headers, ROLES.USER);
      const body = executeSchema.parse(await req.json());

      const appointment = await service.executeAppointmentPayment({
        userId: user.userId,
        userEmail: user.email,
        userName: user.name,
        paymentID: body.paymentID,
      });

      return ok({ appointment });
    } catch (error) {
      return fail(error);
    }
  }
);
