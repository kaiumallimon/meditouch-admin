import { NextRequest } from "next/server";
import { created, fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { UsersService } from "@/modules/users/users.service";

const service = new UsersService();

export async function GET(req: NextRequest) {
  try {
    await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.ADMINS_READ);
    const search = req.nextUrl.searchParams.get("q") || undefined;
    const items = await service.listAdmins(search);
    return ok(items);
  } catch (error) {
    return fail(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.ADMINS_WRITE);
    const body = await req.json();
    const admin = await service.createAdmin(body);
    return created(admin);
  } catch (error) {
    return fail(error);
  }
}
