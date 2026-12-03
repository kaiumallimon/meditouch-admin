import { redirect } from "next/navigation";
import { getAdminServerSession } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS, hasAdminPermission } from "@/core/rbac/permissions";
import { DoctorsService } from "@/modules/doctors/doctors.service";
import type { PaginatedDoctorsResult } from "@/modules/doctors/doctors.types";
import { DoctorsClient } from "@/components/admin/doctors-client";

export const dynamic = "force-dynamic";

export default async function DoctorsPage({
  searchParams,
}: {
  searchParams: Promise<{ register?: string }>;
}) {
  const admin = await getAdminServerSession();
  if (!admin) redirect("/login");

  const role = admin.adminRole!;
  if (!hasAdminPermission(role, ADMIN_PERMISSIONS.DOCTORS_READ)) {
    redirect("/");
  }

  const sp = await searchParams;
  const openRegister = sp.register === "1";

  let initialData: PaginatedDoctorsResult = {
    items: [],
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
    stats: {
      totalDoctors: 0,
      specializationsCount: 0,
      avgFee: 0,
      districtsCount: 0,
      specializations: [],
    },
  };

  try {
    initialData = await new DoctorsService().listPaginated({
      page: 1,
      limit: 10,
      sort: "newest",
    });
  } catch {
    // Keep empty fallback
  }

  return (
    <DoctorsClient
      initialData={initialData}
      canWrite={hasAdminPermission(role, ADMIN_PERMISSIONS.DOCTORS_WRITE)}
      canDelete={hasAdminPermission(role, ADMIN_PERMISSIONS.DOCTORS_DELETE)}
      openRegisterOnMount={openRegister}
    />
  );
}
