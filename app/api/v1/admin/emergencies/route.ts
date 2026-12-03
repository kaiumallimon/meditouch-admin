import { NextRequest } from "next/server";
import { fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { EmergenciesService } from "@/modules/emergencies/emergencies.service";

const service = new EmergenciesService();

export async function GET(req: NextRequest) {
  try {
    await requireRole(req.headers, ROLES.ADMIN);
    const search = req.nextUrl.searchParams.get("q") || undefined;
    const result = await service.list(search);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
