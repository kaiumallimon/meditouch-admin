import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { MessagingService } from "@/modules/messaging/messaging.service";

const service = new MessagingService();

export const GET = withAudit(
  {
    category: "operations",
    action: "messages.conversation.details",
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
      const data = await service.getConversationDetails({
        conversationId: id,
        userId: actor.userId,
      });
      return ok(data);
    } catch (error) {
      return fail(error);
    }
  }
);
