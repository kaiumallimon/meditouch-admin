import { NextRequest } from "next/server";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { AnalyticsService } from "@/modules/analytics/analytics.service";

const service = new AnalyticsService();

export async function GET(req: NextRequest) {
  try {
    await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.ANALYTICS_READ);
    const summary = await service.getDashboardSummary();
    return ok(summary);
  } catch (error) {
    return fail(error);
  }
}
