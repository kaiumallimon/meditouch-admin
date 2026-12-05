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
    action: "messages.conversations.list",
    resourceType: "conversation",
  },
  async (req: NextRequest) => {
    try {
      const actor = await requireAnyRole(req.headers, [
        ROLES.USER,
        ROLES.DOCTOR,
      ]);
      const data = await service.listConversations(actor.userId, actor.role);
      return ok(data);
    } catch (error) {
      return fail(error);
    }
  }
);

export const POST = withAudit(
  {
    category: "operations",
    action: "messages.conversations.open",
    resourceType: "conversation",
  },
  async (req: NextRequest) => {
    try {
      const actor = await requireAnyRole(req.headers, [
        ROLES.USER,
        ROLES.DOCTOR,
      ]);
      const body = await req.json();
      const conversation = await service.getOrCreateConversation({
        actorUserId: actor.userId,
        actorRole: actor.role,
        actorName: actor.name,
        rawInput: body,
      });
      return ok({ conversation });
    } catch (error) {
      return fail(error);
    }
  }
);
