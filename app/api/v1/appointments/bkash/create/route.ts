import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { createAppointmentBkashSchema } from "@/modules/appointments/appointments.service";
import { BkashService } from "@/modules/payments/bkash.service";

const service = new BkashService();

export const POST = withAudit(
  {
    category: "operations",
    action: "appointments.bkash.create",
    resourceType: "appointment",
  },
  async (req: NextRequest) => {
    try {
      const user = await requireRole(req.headers, ROLES.USER);
      const body = createAppointmentBkashSchema.parse(await req.json());
      const origin = req.nextUrl.origin;
      const callbackUrl = `${origin}/api/v1/payments/bkash/callback`;

      const session = await service.createAppointmentPayment({
        userId: user.userId,
        doctorId: body.doctorId,
        date: body.date,
        patientNote: body.patientNote,
        callbackUrl,
      });

      return ok(session);
    } catch (error) {
      return fail(error);
    }
  }
);
