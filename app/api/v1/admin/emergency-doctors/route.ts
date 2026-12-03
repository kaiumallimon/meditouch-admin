import { NextRequest } from "next/server";
import { created, fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { EmergencyDoctorsService } from "@/modules/emergency-doctors/emergency-doctors.service";

const service = new EmergencyDoctorsService();

export async function GET(req: NextRequest) {
  try {
    await requireRole(req.headers, ROLES.ADMIN);
    const search = req.nextUrl.searchParams.get("q") || undefined;
    const items = await service.list(search);
    return ok(items);
  } catch (error) {
    return fail(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireRole(req.headers, ROLES.ADMIN);
    const body = await req.json();
    const item = await service.create(body);
    return created(item);
  } catch (error) {
    return fail(error);
  }
}
