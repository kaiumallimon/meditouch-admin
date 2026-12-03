import { NextRequest } from "next/server";
import { fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { DoctorsService } from "@/modules/doctors/doctors.service";

const service = new DoctorsService();

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireRole(req.headers, ROLES.ADMIN);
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
    await requireRole(req.headers, ROLES.ADMIN);
    const { id } = await context.params;
    const body = await req.json();
    const updated = await service.updateDoctor(id, body);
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
    await requireRole(req.headers, ROLES.ADMIN);
    const { id } = await context.params;
    await service.deleteDoctor(id);
    return ok({ deleted: true });
  } catch (error) {
    return fail(error);
  }
}
