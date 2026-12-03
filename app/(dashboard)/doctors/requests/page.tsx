import { redirect } from "next/navigation";
import { DoctorRequestsClient } from "@/components/admin/doctor-requests-client";
import { getAdminServerSession } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS, hasAdminPermission } from "@/core/rbac/permissions";
import { DoctorApplicationsService } from "@/modules/doctor-applications/doctor-applications.service";
import type { PaginatedDoctorApplicationsResult } from "@/modules/doctor-applications/doctor-applications.types";

export const dynamic = "force-dynamic";

export default async function DoctorRequestsPage() {
  const admin = await getAdminServerSession();
  if (!admin) redirect("/login");

  const role = admin.adminRole!;
  if (!hasAdminPermission(role, ADMIN_PERMISSIONS.DOCTORS_READ)) {
    redirect("/");
  }

  let initialData: PaginatedDoctorApplicationsResult = {
    items: [],
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
    stats: {
      total: 0,
      pending: 0,
      approved: 0,
      declined: 0,
    },
  };

  try {
    initialData = await new DoctorApplicationsService().listPaginated({
      page: 1,
      limit: 10,
      status: "pending",
      sort: "newest",
    });
  } catch {
    // Keep empty fallback
  }

  return (
    <DoctorRequestsClient
      initialData={initialData}
      canWrite={hasAdminPermission(role, ADMIN_PERMISSIONS.DOCTORS_WRITE)}
    />
  );
}
