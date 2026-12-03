import { NextRequest } from "next/server";
import { fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";

export async function GET(req: NextRequest) {
  try {
    const user = await requireRole(req.headers, ROLES.USER);
    return ok({ profile: user, panel: "flutter_user" });
  } catch (error) {
    return fail(error);
  }
}
