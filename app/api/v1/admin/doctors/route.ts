import { NextRequest } from "next/server";
import { created, fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { DoctorsService } from "@/modules/doctors/doctors.service";
import type { DoctorSortOption } from "@/modules/doctors/doctors.types";

const service = new DoctorsService();

const VALID_SORTS = new Set<DoctorSortOption>([
  "newest",
  "name_asc",
  "fee_asc",
  "fee_desc",
]);

export async function GET(req: NextRequest) {
  try {
    await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.DOCTORS_READ);
    const sp = req.nextUrl.searchParams;
    const search = sp.get("q") || undefined;
    const specialization = sp.get("specialization") || undefined;
    const sortRaw = sp.get("sort") as DoctorSortOption | null;
    const sort: DoctorSortOption =
      sortRaw && VALID_SORTS.has(sortRaw) ? sortRaw : "newest";
    const page = Number(sp.get("page") || "1");
    const limit = Number(sp.get("limit") || "10");

    const result = await service.listPaginated({
      page: Number.isFinite(page) ? page : 1,
      limit: Number.isFinite(limit) ? limit : 10,
      search,
      specialization,
      sort,
    });
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.DOCTORS_WRITE);
    const body = await req.json();
    const result = await service.createDoctor(body);
    return created(result);
  } catch (error) {
    return fail(error);
  }
}
