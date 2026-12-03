import { NextRequest } from "next/server";
import { fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";

export async function GET(req: NextRequest) {
  try {
    const doctor = await requireRole(req.headers, ROLES.DOCTOR);
    return ok({ profile: doctor, panel: "flutter_doctor" });
  } catch (error) {
    return fail(error);
  }
}
