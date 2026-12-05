import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { MessagingService } from "@/modules/messaging/messaging.service";

const service = new MessagingService();

export const POST = withAudit(
  {
    category: "operations",
    action: "messages.read",
    resourceType: "conversation",
  },
  async (
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
  ) => {
    try {
      const actor = await requireAnyRole(req.headers, [
        ROLES.USER,
        ROLES.DOCTOR,
      ]);
      const { id } = await context.params;
      await service.markAsRead({
        conversationId: id,
        userId: actor.userId,
        role: actor.role,
      });
      return ok({ read: true });
    } catch (error) {
      return fail(error);
    }
  }
);
