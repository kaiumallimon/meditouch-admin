import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { AppointmentsService } from "@/modules/appointments/appointments.service";

const service = new AppointmentsService();

export const GET = withAudit(
  { category: "doctor", action: "user.appointments.list", resourceType: "appointment" },
  async (req: NextRequest) => {
    try {
      const user = await requireRole(req.headers, ROLES.USER);
      const appointments = await service.listUserAppointments(user.userId);
      return ok({ appointments });
    } catch (error) {
      return fail(error);
    }
  }
);
