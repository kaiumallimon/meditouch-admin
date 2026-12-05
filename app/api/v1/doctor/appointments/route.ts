import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { DoctorPanelService } from "@/modules/doctor-panel/doctor-panel.service";

const service = new DoctorPanelService();

export const GET = withAudit(
  {
    category: "doctor",
    action: "doctor.appointments.list",
    resourceType: "appointment",
  },
  async (req: NextRequest) => {
    try {
      const doctor = await requireRole(req.headers, ROLES.DOCTOR);
      const date = req.nextUrl.searchParams.get("date") ?? undefined;
      const appointments = await service.listAppointments(doctor.userId, date);
      return ok({ appointments });
    } catch (error) {
      return fail(error);
    }
  }
);
