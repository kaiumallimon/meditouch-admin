import { NextRequest } from "next/server";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { isValidRole, type AppRole } from "@/core/rbac/roles";
import { UsersService } from "@/modules/users/users.service";

const service = new UsersService();

export async function GET(req: NextRequest) {
  try {
    await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.USERS_READ);
    const roleParam = req.nextUrl.searchParams.get("role");
    const role: AppRole | undefined = isValidRole(roleParam)
      ? roleParam
      : undefined;
    const search = req.nextUrl.searchParams.get("q") || undefined;
    const items = await service.listUsers(role, search);
    return ok(items);
  } catch (error) {
    return fail(error);
  }
}
