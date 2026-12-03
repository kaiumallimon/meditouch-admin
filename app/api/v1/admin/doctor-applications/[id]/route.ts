import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { DoctorApplicationsService } from "@/modules/doctor-applications/doctor-applications.service";

const service = new DoctorApplicationsService();

export const GET = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "doctor",
    action: "doctor_applications.read",
    resourceType: "doctor_application",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req: NextRequest, context) => {
    try {
      await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.DOCTORS_READ);
      const { id } = await context.params;
      const application = await service.getApplication(id);
      return ok(application);
    } catch (error) {
      return fail(error);
    }
  }
);
