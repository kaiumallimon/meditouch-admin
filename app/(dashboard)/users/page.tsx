import { redirect } from "next/navigation";
import { getAdminServerSession } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS, hasAdminPermission } from "@/core/rbac/permissions";
import { UsersService } from "@/modules/users/users.service";
import type { PaginatedUsersResult } from "@/modules/users/users.types";
import { UsersClient } from "@/components/admin/users-client";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const admin = await getAdminServerSession();
  if (!admin) redirect("/login");

  const role = admin.adminRole!;
  if (!hasAdminPermission(role, ADMIN_PERMISSIONS.USERS_READ)) {
    redirect("/");
  }

  let initialData: PaginatedUsersResult = {
    items: [],
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
    stats: {
      totalUsers: 0,
      patientsCount: 0,
      doctorsCount: 0,
      adminsCount: 0,
    },
  };

  try {
    initialData = await new UsersService().listPaginated({
      page: 1,
      limit: 10,
      sort: "newest",
    });
  } catch {
    // Keep empty fallback
  }

  return (
    <UsersClient
      initialData={initialData}
      currentUserId={admin.userId}
      canDelete={hasAdminPermission(role, ADMIN_PERMISSIONS.USERS_DELETE)}
    />
  );
}
