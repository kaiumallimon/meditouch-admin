import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";

export const GET = withAudit(
  { category: "user", action: "user.profile.read", resourceType: "user" },
  async (req: NextRequest) => {
    try {
      const user = await requireRole(req.headers, ROLES.USER);
      return ok({ profile: user, panel: "flutter_user" });
    } catch (error) {
      return fail(error);
    }
  }
);
