import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { telemedicineService } from "@/modules/telemedicine/telemedicine.service";

export const POST = withAudit(
  {
    category: "operations",
    action: "telemedicine.call.initiate",
    resourceType: "call_session",
  },
  async (req: NextRequest) => {
    try {
      const actor = await requireAnyRole(req.headers, [ROLES.DOCTOR]);
      const body = await req.json();
      const data = await telemedicineService.initiateCall({
        doctorUserId: actor.userId,
        rawInput: body,
      });
      return ok(data, 201);
    } catch (error) {
      return fail(error);
    }
  }
);
