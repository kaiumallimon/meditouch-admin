import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { AppointmentsService } from "@/modules/appointments/appointments.service";

const service = new AppointmentsService();

export const GET = withAudit(
  { category: "doctor", action: "user.doctor.queue", resourceType: "doctor" },
  async (
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
  ) => {
    try {
      const user = await requireRole(req.headers, ROLES.USER);
      const { id } = await context.params;
      const now = new Date(Date.now() + 6 * 60 * 60 * 1000);
      const defaultDate = now.toISOString().slice(0, 10);
      const date = req.nextUrl.searchParams.get("date") || defaultDate;
      const queue = await service.getDoctorQueue(id, date, user.userId);
      return ok({ queue });
    } catch (error) {
      return fail(error);
    }
  }
);
