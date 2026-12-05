import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { prescriptionsService } from "@/modules/prescriptions/prescriptions.service";

export const GET = withAudit(
  {
    category: "operations",
    action: "prescriptions.by_appointment",
    resourceType: "prescription",
  },
  async (
    req: NextRequest,
    context: { params: Promise<{ appointmentId: string }> }
  ) => {
    try {
      const actor = await requireAnyRole(req.headers, [
        ROLES.USER,
        ROLES.DOCTOR,
      ]);
      const { appointmentId } = await context.params;
      const prescription = await prescriptionsService.getByAppointment({
        appointmentId,
        actorUserId: actor.userId,
      });
      return ok({ prescription });
    } catch (error) {
      return fail(error);
    }
  }
);
