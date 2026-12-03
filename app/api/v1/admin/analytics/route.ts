import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { AnalyticsService } from "@/modules/analytics/analytics.service";

const service = new AnalyticsService();

export const GET = withAudit(
  { category: "admin", action: "analytics.read", resourceType: "analytics" },
  async (req: NextRequest) => {
    try {
      await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.ANALYTICS_READ);
      const summary = await service.getDashboardSummary();
      return ok(summary);
    } catch (error) {
      return fail(error);
    }
  }
);
