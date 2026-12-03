import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { DoctorApplicationsService } from "@/modules/doctor-applications/doctor-applications.service";

const service = new DoctorApplicationsService();

export const POST = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "doctor",
    action: "doctor_applications.decline",
    resourceType: "doctor_application",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req: NextRequest, context) => {
    try {
      const admin = await requireAdminPermission(
        req.headers,
        ADMIN_PERMISSIONS.DOCTORS_WRITE
      );
      const { id } = await context.params;
      const body = await req.json();
      const result = await service.declineApplication(id, body, {
        userId: admin.userId,
        name: admin.name,
      });
      return ok(result);
    } catch (error) {
      return fail(error);
    }
  }
);
