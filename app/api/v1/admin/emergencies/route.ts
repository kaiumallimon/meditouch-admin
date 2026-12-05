import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { EmergenciesService } from "@/modules/emergencies/emergencies.service";

const service = new EmergenciesService();

export const GET = withAudit(
  {
    category: "operations",
    action: "emergencies.list",
    resourceType: "emergency",
    getAuditMode: "failures_only",
  },
  async (req: NextRequest) => {
    try {
      await requireAdminPermission(
        req.headers,
        ADMIN_PERMISSIONS.EMERGENCIES_READ
      );
      const search = req.nextUrl.searchParams.get("q") || undefined;
      const result = await service.list(search);
      return ok(result);
    } catch (error) {
      return fail(error);
    }
  }
);
