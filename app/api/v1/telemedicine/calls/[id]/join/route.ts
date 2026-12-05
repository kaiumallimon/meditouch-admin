import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { telemedicineService } from "@/modules/telemedicine/telemedicine.service";

export const POST = withAudit(
  {
    category: "operations",
    action: "telemedicine.call.join",
    resourceType: "call_session",
  },
  async (
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
  ) => {
    try {
      const actor = await requireAnyRole(req.headers, [
        ROLES.USER,
        ROLES.DOCTOR,
      ]);
      const { id } = await context.params;
      const data = await telemedicineService.joinCall({
        callSessionId: id,
        actorUserId: actor.userId,
        actorRole: actor.role,
      });
      return ok(data);
    } catch (error) {
      return fail(error);
    }
  }
);
