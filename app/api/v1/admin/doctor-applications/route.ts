import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { DoctorApplicationsService } from "@/modules/doctor-applications/doctor-applications.service";
import type {
  DoctorApplicationSortOption,
  DoctorApplicationStatus,
} from "@/modules/doctor-applications/doctor-applications.types";

const service = new DoctorApplicationsService();

export const GET = withAudit(
  {
    category: "doctor",
    action: "doctor_applications.list",
    resourceType: "doctor_application",
  },
  async (req: NextRequest) => {
    try {
      await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.DOCTORS_READ);
      const sp = req.nextUrl.searchParams;
      const page = Number(sp.get("page") || "1");
      const limit = Number(sp.get("limit") || "10");
      const status =
        (sp.get("status") as DoctorApplicationStatus | "all") || "all";
      const search = sp.get("q") || undefined;
      const sort = (sp.get("sort") as DoctorApplicationSortOption) || "newest";

      const result = await service.listPaginated({
        page,
        limit,
        status,
        search,
        sort,
      });
      return ok(result);
    } catch (error) {
      return fail(error);
    }
  }
);
