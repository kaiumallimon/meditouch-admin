import { NextRequest } from "next/server";
import { AppError, fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { UsersService } from "@/modules/users/users.service";

const service = new UsersService();

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAdminPermission(
      req.headers,
      ADMIN_PERMISSIONS.USERS_DELETE
    );
    const { id } = await context.params;
    const body = (await req.json()) as { suspended?: unknown };
    if (typeof body.suspended !== "boolean") {
      throw new AppError(400, "Invalid suspended flag", "VALIDATION_ERROR");
    }
    const updated = await service.setUserSuspended(
      id,
      actor.userId,
      body.suspended
    );
    return ok(updated);
  } catch (error) {
    return fail(error);
  }
}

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
