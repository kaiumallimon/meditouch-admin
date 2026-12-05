import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { prescriptionsService } from "@/modules/prescriptions/prescriptions.service";

export const POST = withAudit(
  {
    category: "operations",
    action: "prescriptions.upsert",
    resourceType: "prescription",
  },
  async (req: NextRequest) => {
    try {
      const actor = await requireAnyRole(req.headers, [ROLES.DOCTOR]);
      const body = await req.json();
      const data = await prescriptionsService.upsertPrescription({
        doctorUserId: actor.userId,
        rawInput: body,
      });
      return ok(data, 201);
    } catch (error) {
      return fail(error);
    }
  }
);
