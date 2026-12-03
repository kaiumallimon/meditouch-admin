import { NextRequest } from "next/server";
import { created, fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { DoctorsService } from "@/modules/doctors/doctors.service";

const service = new DoctorsService();

export async function GET(req: NextRequest) {
  try {
    await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.DOCTORS_READ);
    const search = req.nextUrl.searchParams.get("q") || undefined;
    const items = await service.listDoctors(search);
    return ok(items);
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
