import { NextRequest } from "next/server";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { UsersService } from "@/modules/users/users.service";

const service = new UsersService();

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.USERS_READ);
    const { id } = await context.params;
    const sessions = await service.listUserSessions(id);
    return ok(sessions);
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.USERS_DELETE);
    const { id } = await context.params;
    const sessionId = req.nextUrl.searchParams.get("sessionId") || undefined;
    const revokedCount = await service.revokeUserSessions(id, sessionId);
    return ok({ revokedCount });
  } catch (error) {
    return fail(error);
  }
}
