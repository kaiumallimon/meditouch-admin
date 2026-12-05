import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { pushNotificationService } from "@/modules/notifications/push.service";

export const POST = withAudit(
  {
    category: "operations",
    action: "notifications.device.register",
    resourceType: "device_token",
  },
  async (req: NextRequest) => {
    try {
      const actor = await requireAnyRole(req.headers, [
        ROLES.USER,
        ROLES.DOCTOR,
        ROLES.ADMIN,
      ]);
      const body = await req.json();
      await pushNotificationService.registerDeviceToken({
        userId: actor.userId,
        rawInput: body,
      });
      return ok({ registered: true });
    } catch (error) {
      return fail(error);
    }
  }
);

export const DELETE = withAudit(
  {
    category: "operations",
    action: "notifications.device.unregister",
    resourceType: "device_token",
  },
  async (req: NextRequest) => {
    try {
      const actor = await requireAnyRole(req.headers, [
        ROLES.USER,
        ROLES.DOCTOR,
        ROLES.ADMIN,
      ]);
      const body = await req.json();
      await pushNotificationService.unregisterDeviceToken({
        userId: actor.userId,
        rawInput: body,
      });
      return ok({ unregistered: true });
    } catch (error) {
      return fail(error);
    }
  }
);
