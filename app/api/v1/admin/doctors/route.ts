import { NextRequest } from "next/server";
import { created, fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { DoctorsService } from "@/modules/doctors/doctors.service";

const service = new DoctorsService();

export async function GET(req: NextRequest) {
  try {
    await requireRole(req.headers, ROLES.ADMIN);
    const search = req.nextUrl.searchParams.get("q") || undefined;
    const items = await service.listDoctors(search);
    return ok(items);
  } catch (error) {
    return fail(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireRole(req.headers, ROLES.ADMIN);
    const body = await req.json();
    const result = await service.createDoctor(body);
    return created(result);
  } catch (error) {
    return fail(error);
  }
}
