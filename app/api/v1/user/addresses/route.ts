import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { created, fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { AddressesService } from "@/modules/addresses/addresses.service";

const service = new AddressesService();

export const GET = withAudit(
  { category: "user", action: "user.addresses.list", resourceType: "address" },
  async (req: NextRequest) => {
    try {
      const user = await requireRole(req.headers, ROLES.USER);
      const addresses = await service.listByUser(user.userId);
      return ok({ addresses });
    } catch (error) {
      return fail(error);
    }
  }
);

export const POST = withAudit(
  { category: "user", action: "user.addresses.create", resourceType: "address" },
  async (req: NextRequest) => {
    try {
      const user = await requireRole(req.headers, ROLES.USER);
      const body = await req.json();
      const address = await service.create(user.userId, body);
      return created({ address });
    } catch (error) {
      return fail(error);
    }
  }
);
