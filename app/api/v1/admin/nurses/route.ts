import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { created, fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { NursesService } from "@/modules/nurses/nurses.service";
import type { NurseSortOption } from "@/modules/nurses/nurses.types";

const service = new NursesService();

export const GET = withAudit(
  { category: "operations", action: "nurses.list", resourceType: "nurse" },
  async (req: NextRequest) => {
    try {
      await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.NURSES_READ);
      const sp = req.nextUrl.searchParams;
      const page = Number(sp.get("page") || "1");
      const limit = Number(sp.get("limit") || "10");
      const search = sp.get("q") || undefined;
      const district = sp.get("district") || "all";
      const sort = (sp.get("sort") as NurseSortOption) || "newest";

      const result = await service.listPaginated({
        page,
        limit,
        search,
        district,
        sort,
      });
      return ok(result);
    } catch (error) {
      return fail(error);
    }
  }
);

export const POST = withAudit(
  { category: "operations", action: "nurses.create", resourceType: "nurse" },
  async (req: NextRequest) => {
    try {
      await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.NURSES_WRITE);
      const body = await req.json();
      const result = await service.createNurse(body);
      return created(result);
    } catch (error) {
      return fail(error);
    }
  }
);
