import { NextRequest } from "next/server";
import { fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { AnalyticsService } from "@/modules/analytics/analytics.service";

const service = new AnalyticsService();

export async function GET(req: NextRequest) {
  try {
    await requireRole(req.headers, ROLES.ADMIN);
    const summary = await service.getDashboardSummary();
    return ok(summary);
  } catch (error) {
    return fail(error);
  }
}
