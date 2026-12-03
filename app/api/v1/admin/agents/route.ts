import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { created, fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { AgentsService } from "@/modules/agents/agents.service";

const service = new AgentsService();

export const GET = withAudit(
  { category: "operations", action: "agents.list", resourceType: "agent" },
  async (req: NextRequest) => {
    try {
      await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.AGENTS_READ);
      const search = req.nextUrl.searchParams.get("q") || undefined;
      const items = await service.list(search);
      return ok(items);
    } catch (error) {
      return fail(error);
    }
  }
);

export const POST = withAudit(
  { category: "operations", action: "agents.create", resourceType: "agent" },
  async (req: NextRequest) => {
    try {
      await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.AGENTS_WRITE);
      const body = await req.json();
      const result = await service.create(body);
      return created(result);
    } catch (error) {
      return fail(error);
    }
  }
);
