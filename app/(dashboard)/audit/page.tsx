import { redirect } from "next/navigation";
import { getAdminServerSession } from "@/core/rbac/guard";
import {
  ADMIN_PERMISSIONS,
  getPermissionsForAdminRole,
  hasAdminPermission,
} from "@/core/rbac/permissions";
import { AuditService } from "@/modules/audit/audit.service";
import type { PaginatedAuditResult } from "@/modules/audit/audit.types";
import { AuditClient } from "@/components/admin/audit-client";

export const dynamic = "force-dynamic";

export default async function AuditPage() {
  const admin = await getAdminServerSession();
  if (!admin) redirect("/login");

  const role = admin.adminRole!;
  if (!hasAdminPermission(role, ADMIN_PERMISSIONS.ADMINS_READ)) {
    redirect("/");
  }

  let initialData: PaginatedAuditResult = {
    items: [],
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
    stats: {
      totalEvents: 0,
      successCount: 0,
      deniedCount: 0,
      errorCount: 0,
      activityOverTime: [],
      eventDistribution: [],
    },
  };

  try {
    initialData = await new AuditService().listPaginated(
      {
        page: 1,
        limit: 20,
      },
      getPermissionsForAdminRole(role)
    );
  } catch {
    // Keep empty fallback
  }

  return <AuditClient initialData={initialData} />;
}
