import { NextRequest } from "next/server";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { UsersService } from "@/modules/users/users.service";

const service = new UsersService();

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAdminPermission(
      req.headers,
      ADMIN_PERMISSIONS.USERS_DELETE
    );
    const { id } = await context.params;
    await service.deleteAccount(id, actor.userId);
    return ok({ deleted: true });
  } catch (error) {
    return fail(error);
  }
}
