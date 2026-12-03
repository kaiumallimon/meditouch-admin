import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { created, fail } from "@/core/http/response";
import { DoctorApplicationsService } from "@/modules/doctor-applications/doctor-applications.service";

const service = new DoctorApplicationsService();

export const POST = withAudit(
  {
    category: "doctor",
    action: "doctor_applications.submit",
    resourceType: "doctor_application",
  },
  async (req: NextRequest) => {
    try {
      const body = await req.json();
      const result = await service.submitApplication(body);
      return created({
        id: result.application.id,
        status: result.application.status,
        emailSent: result.emailSent,
      });
    } catch (error) {
      return fail(error);
    }
  }
);
