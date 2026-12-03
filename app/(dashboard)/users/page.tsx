import { redirect } from "next/navigation";
import { getAdminServerSession } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS, hasAdminPermission } from "@/core/rbac/permissions";
import { UsersService } from "@/modules/users/users.service";
import { UsersClient } from "@/components/admin/users-client";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const admin = await getAdminServerSession();
  if (!admin) redirect("/login");

  const role = admin.adminRole!;
  if (!hasAdminPermission(role, ADMIN_PERMISSIONS.USERS_READ)) {
    redirect("/");
  }

  let users = [] as Awaited<ReturnType<UsersService["listUsers"]>>;
  try {
    users = await new UsersService().listUsers();
  } catch {
    users = [];
  }

  return (
    <UsersClient
      initialUsers={users}
      currentUserId={admin.userId}
      canDelete={hasAdminPermission(role, ADMIN_PERMISSIONS.USERS_DELETE)}
    />
  );
}
