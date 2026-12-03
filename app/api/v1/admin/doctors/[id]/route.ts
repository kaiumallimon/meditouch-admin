import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { DoctorsService } from "@/modules/doctors/doctors.service";

const service = new DoctorsService();

export const GET = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "doctor",
    action: "doctors.read",
    resourceType: "doctor",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req, context) => {
    try {
      await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.DOCTORS_READ);
      const { id } = await context.params;
      const doctor = await service.getDoctor(id);
      return ok(doctor);
    } catch (error) {
      return fail(error);
    }
  }
);

export const PATCH = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "doctor",
    action: "doctors.update",
    resourceType: "doctor",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req, context) => {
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
);

export const DELETE = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "doctor",
    action: "doctors.delete",
    resourceType: "doctor",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req, context) => {
    try {
      await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.DOCTORS_DELETE);
      const { id } = await context.params;
      await service.deleteDoctor(id);
      return ok({ deleted: true });
    } catch (error) {
      return fail(error);
    }
  }
);
