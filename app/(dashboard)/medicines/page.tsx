import { redirect } from "next/navigation";
import { MedicinesClient } from "@/components/admin/medicines-client";
import { getAdminServerSession } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS, hasAdminPermission } from "@/core/rbac/permissions";
import { MedicinesService } from "@/modules/medicines/medicines.service";
import type { PaginatedMedicinesResult } from "@/modules/medicines/medicines.types";

export const dynamic = "force-dynamic";

export default async function MedicinesPage() {
  const admin = await getAdminServerSession();
  if (!admin) redirect("/login");

  const role = admin.adminRole!;
  if (!hasAdminPermission(role, ADMIN_PERMISSIONS.MEDICINES_READ)) {
    redirect("/");
  }

  let initialData: PaginatedMedicinesResult = {
    items: [],
    total: 0,
    page: 1,
    limit: 12,
    totalPages: 1,
    facets: {
      categories: [],
      dosageForms: [],
      manufacturers: [],
    },
    stats: {
      totalMedicines: 0,
      inStockCount: 0,
      rxCount: 0,
      otcCount: 0,
      categoriesCount: 0,
      manufacturersCount: 0,
    },
  };

  try {
    initialData = await new MedicinesService().listPaginated({
      page: 1,
      limit: 12,
      sort: "featured",
    });
  } catch {
    // Keep empty fallback
  }

  return (
    <MedicinesClient
      initialData={initialData}
      canWrite={hasAdminPermission(role, ADMIN_PERMISSIONS.MEDICINES_WRITE)}
    />
  );
}
