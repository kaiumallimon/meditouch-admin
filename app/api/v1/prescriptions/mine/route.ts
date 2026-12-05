import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { prescriptionsService } from "@/modules/prescriptions/prescriptions.service";

export const GET = withAudit(
  {
    category: "operations",
    action: "prescriptions.mine",
    resourceType: "prescription",
  },
  async (req: NextRequest) => {
    try {
      const actor = await requireAnyRole(req.headers, [ROLES.USER]);
      const prescriptions =
          await prescriptionsService.listPatientPrescriptions(actor.userId);
      return ok({ prescriptions });
    } catch (error) {
      return fail(error);
    }
  }
);
