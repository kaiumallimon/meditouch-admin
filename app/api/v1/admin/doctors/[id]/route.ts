import { NextRequest } from "next/server";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { DoctorsService } from "@/modules/doctors/doctors.service";

const service = new DoctorsService();

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.DOCTORS_READ);
    const { id } = await context.params;
    const doctor = await service.getDoctor(id);
    return ok(doctor);
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.DOCTORS_WRITE);
    const { id } = await context.params;
    const body = (await req.json()) as Record<string, unknown>;
    const updated =
      typeof body.status === "string"
        ? await service.setDoctorStatus(id, {
            status: body.status as "active" | "suspended",
          })
        : "email" in body
          ? await service.updateDoctorIdentity(id, {
              name: typeof body.name === "string" ? body.name : undefined,
              email: typeof body.email === "string" ? body.email : undefined,
            })
          : await service.updateDoctor(id, body);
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
    await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.DOCTORS_DELETE);
    const { id } = await context.params;
    await service.deleteDoctor(id);
    return ok({ deleted: true });
  } catch (error) {
    return fail(error);
  }
}
