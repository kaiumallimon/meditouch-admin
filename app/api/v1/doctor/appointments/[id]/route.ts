import { NextRequest } from "next/server";
import { z } from "zod";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { DoctorPanelService } from "@/modules/doctor-panel/doctor-panel.service";

const patchStatusSchema = z.object({
  status: z.enum(["pending", "in_progress", "completed", "cancelled"]),
});

const service = new DoctorPanelService();

export const PATCH = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "doctor",
    action: "doctor.appointments.update_status",
    resourceType: "appointment",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req: NextRequest, context) => {
    try {
      const doctor = await requireRole(req.headers, ROLES.DOCTOR);
      const { id } = await context.params;
      const body = patchStatusSchema.parse(await req.json());
      const appointment = await service.updateAppointmentStatus(
        doctor.userId,
        id,
        body.status
      );
      return ok({ appointment });
    } catch (error) {
      return fail(error);
    }
  }
);
