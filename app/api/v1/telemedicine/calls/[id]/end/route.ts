import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { telemedicineService } from "@/modules/telemedicine/telemedicine.service";

export const POST = withAudit(
  {
    category: "operations",
    action: "telemedicine.call.end",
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
      const body = await req.json().catch(() => ({}));
      const data = await telemedicineService.updateCallStatus({
        callSessionId: id,
        actorUserId: actor.userId,
        rawInput: body,
      });
      return ok(data);
    } catch (error) {
      return fail(error);
    }
  }
);
