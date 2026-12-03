import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { isValidRole, type AppRole } from "@/core/rbac/roles";
import { UsersService } from "@/modules/users/users.service";
import type { UserSortOption } from "@/modules/users/users.types";

const service = new UsersService();

const VALID_SORTS = new Set<UserSortOption>([
  "newest",
  "oldest",
  "name_asc",
  "role_asc",
]);

export const GET = withAudit(
  { category: "user", action: "users.list", resourceType: "user" },
  async (req: NextRequest) => {
    try {
      await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.USERS_READ);
      const sp = req.nextUrl.searchParams;

      const page = Number(sp.get("page") || "1");
      const limit = Number(sp.get("limit") || "10");
      const roleParam = sp.get("role");
      const role: AppRole | undefined = isValidRole(roleParam)
        ? roleParam
        : undefined;
      const search = sp.get("q") || undefined;
      const sortRaw = sp.get("sort") as UserSortOption | null;
      const sort: UserSortOption =
        sortRaw && VALID_SORTS.has(sortRaw) ? sortRaw : "newest";

      const result = await service.listPaginated({
        page: Number.isFinite(page) ? page : 1,
        limit: Number.isFinite(limit) ? limit : 10,
        role,
        search,
        sort,
      });
      return ok(result);
    } catch (error) {
      return fail(error);
    }
  }
);
