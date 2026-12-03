import { redirect } from "next/navigation";
import { getAdminServerSession } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS, hasAdminPermission } from "@/core/rbac/permissions";
import { UsersService } from "@/modules/users/users.service";
import { AdminsClient } from "@/components/admin/admins-client";

export const dynamic = "force-dynamic";

export default async function AdminsPage() {
  const admin = await getAdminServerSession();
  if (!admin) redirect("/login");

  const role = admin.adminRole!;
  if (!hasAdminPermission(role, ADMIN_PERMISSIONS.ADMINS_READ)) {
    redirect("/");
  }

  let admins = [] as Awaited<ReturnType<UsersService["listAdmins"]>>;
  try {
    admins = await new UsersService().listAdmins();
  } catch {
    admins = [];
  }

  return (
    <AdminsClient
      initialAdmins={admins}
      currentUserId={admin.userId}
      canWrite={hasAdminPermission(role, ADMIN_PERMISSIONS.ADMINS_WRITE)}
      canDelete={hasAdminPermission(role, ADMIN_PERMISSIONS.ADMINS_DELETE)}
    />
  );
}
