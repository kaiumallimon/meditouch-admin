import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { created, fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { EmergencyDoctorsService } from "@/modules/emergency-doctors/emergency-doctors.service";

const service = new EmergencyDoctorsService();

export const GET = withAudit(
  {
    category: "doctor",
    action: "emergency_doctors.list",
    resourceType: "emergency_doctor",
  },
  async (req: NextRequest) => {
    try {
      await requireAdminPermission(
        req.headers,
        ADMIN_PERMISSIONS.EMERGENCY_DOCTORS_READ
      );
      const search = req.nextUrl.searchParams.get("q") || undefined;
      const items = await service.list(search);
      return ok(items);
    } catch (error) {
      return fail(error);
    }
  }
);

export const POST = withAudit(
  {
    category: "doctor",
    action: "emergency_doctors.create",
    resourceType: "emergency_doctor",
  },
  async (req: NextRequest) => {
    try {
      await requireAdminPermission(
        req.headers,
        ADMIN_PERMISSIONS.EMERGENCY_DOCTORS_WRITE
      );
      const body = await req.json();
      const item = await service.create(body);
      return created(item);
    } catch (error) {
      return fail(error);
    }
  }
);
