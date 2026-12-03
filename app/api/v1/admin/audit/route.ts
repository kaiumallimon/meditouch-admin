import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import {
  ADMIN_PERMISSIONS,
  getPermissionsForAdminRole,
} from "@/core/rbac/permissions";
import { AuditService } from "@/modules/audit/audit.service";
import type {
  AuditCategory,
  AuditOutcome,
  AuditSortOption,
} from "@/modules/audit/audit.types";

const service = new AuditService();

const VALID_CATEGORIES = new Set<AuditCategory>([
  "auth",
  "admin",
  "doctor",
  "user",
  "operations",
  "security",
]);

const VALID_OUTCOMES = new Set<AuditOutcome>(["success", "denied", "error"]);
const VALID_SORTS = new Set<AuditSortOption>(["newest", "oldest", "slowest"]);

export const GET = withAudit(
  { category: "security", action: "audit.list", resourceType: "audit_log" },
  async (req: NextRequest) => {
    try {
      const actor = await requireAdminPermission(
        req.headers,
        ADMIN_PERMISSIONS.ADMINS_READ
      );
      const perms = actor.adminRole
        ? getPermissionsForAdminRole(actor.adminRole)
        : [];
      const sp = req.nextUrl.searchParams;
      const page = Number(sp.get("page") || "1");
      const limit = Number(sp.get("limit") || "20");
      const catRaw = sp.get("category") as AuditCategory | null;
      const outRaw = sp.get("outcome") as AuditOutcome | null;
      const sortRaw = sp.get("sort") as AuditSortOption | null;
      const search = sp.get("q") || undefined;

      const result = await service.listPaginated(
        {
          page: Number.isFinite(page) ? page : 1,
          limit: Number.isFinite(limit) ? limit : 20,
          category:
            catRaw && VALID_CATEGORIES.has(catRaw) ? catRaw : undefined,
          outcome: outRaw && VALID_OUTCOMES.has(outRaw) ? outRaw : undefined,
          sort: sortRaw && VALID_SORTS.has(sortRaw) ? sortRaw : "newest",
          search,
          tz: sp.get("tz") || undefined,
        },
        perms
      );
      return ok(result);
    } catch (error) {
      return fail(error);
    }
  }
);
