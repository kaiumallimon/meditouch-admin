import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { ChargesSettingsService } from "@/modules/settings/charges.service";

const service = new ChargesSettingsService();

export const GET = withAudit(
  {
    category: "operations",
    action: "settings.charges.read",
    resourceType: "settings",
  },
  async (req: NextRequest) => {
    try {
      await requireAdminPermission(
        req.headers,
        ADMIN_PERMISSIONS.MEDICINES_READ
      );
      const charges = await service.getCharges();
      return ok(charges);
    } catch (error) {
      return fail(error);
    }
  }
);

export const PATCH = withAudit(
  {
    category: "operations",
    action: "settings.charges.update",
    resourceType: "settings",
  },
  async (req: NextRequest) => {
    try {
      await requireAdminPermission(
        req.headers,
        ADMIN_PERMISSIONS.MEDICINES_WRITE
      );
      const body = await req.json();
      const updated = await service.updateCharges(body);
      return ok(updated);
    } catch (error) {
      return fail(error);
    }
  }
);
