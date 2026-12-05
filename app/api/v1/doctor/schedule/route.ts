import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { DoctorPanelService } from "@/modules/doctor-panel/doctor-panel.service";

const service = new DoctorPanelService();

export const GET = withAudit(
  { category: "doctor", action: "doctor.schedule.read", resourceType: "schedule" },
  async (req: NextRequest) => {
    try {
      const doctor = await requireRole(req.headers, ROLES.DOCTOR);
      const schedule = await service.getSchedule(doctor.userId);
      return ok({ schedule });
    } catch (error) {
      return fail(error);
    }
  }
);

export const PUT = withAudit(
  { category: "doctor", action: "doctor.schedule.update", resourceType: "schedule" },
  async (req: NextRequest) => {
    try {
      const doctor = await requireRole(req.headers, ROLES.DOCTOR);
      const body = await req.json();
      const schedule = await service.updateSchedule(doctor.userId, body);
      return ok({ schedule });
    } catch (error) {
      return fail(error);
    }
  }
);
