import { NextRequest } from "next/server";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { EmergencyDoctorsService } from "@/modules/emergency-doctors/emergency-doctors.service";

const service = new EmergencyDoctorsService();

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminPermission(
      req.headers,
      ADMIN_PERMISSIONS.EMERGENCY_DOCTORS_WRITE
    );
    const { id } = await context.params;
    const body = await req.json();
    const updated = await service.update(id, body);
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
    await requireAdminPermission(
      req.headers,
      ADMIN_PERMISSIONS.EMERGENCY_DOCTORS_DELETE
    );
    const { id } = await context.params;
    await service.remove(id);
    return ok({ deleted: true });
  } catch (error) {
    return fail(error);
  }
}
