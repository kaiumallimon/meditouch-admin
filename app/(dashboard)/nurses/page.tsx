import { redirect } from "next/navigation";
import { NursesClient } from "@/components/admin/nurses-client";
import { getAdminServerSession } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS, hasAdminPermission } from "@/core/rbac/permissions";
import { NursesService } from "@/modules/nurses/nurses.service";
import type { PaginatedNursesResult } from "@/modules/nurses/nurses.types";

export const dynamic = "force-dynamic";

export default async function NursesPage({
  searchParams,
}: {
  searchParams: Promise<{ register?: string }>;
}) {
  const admin = await getAdminServerSession();
  if (!admin) redirect("/login");

  const role = admin.adminRole!;
  if (!hasAdminPermission(role, ADMIN_PERMISSIONS.NURSES_READ)) {
    redirect("/");
  }

  const sp = await searchParams;
  const openRegister = sp.register === "1";

  let initialData: PaginatedNursesResult = {
    items: [],
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
    stats: {
      totalNurses: 0,
      activeNurses: 0,
      avgCharge: 0,
      districtsCount: 0,
      districts: [],
    },
  };

  try {
    initialData = await new NursesService().listPaginated({
      page: 1,
      limit: 10,
      sort: "newest",
    });
  } catch {
    // Keep empty fallback
  }

  return (
    <NursesClient
      initialData={initialData}
      canWrite={hasAdminPermission(role, ADMIN_PERMISSIONS.NURSES_WRITE)}
      canDelete={hasAdminPermission(role, ADMIN_PERMISSIONS.NURSES_DELETE)}
      openRegisterOnMount={openRegister}
    />
  );
}
