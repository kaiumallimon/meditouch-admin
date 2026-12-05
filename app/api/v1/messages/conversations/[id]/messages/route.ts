import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { created, fail, ok } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { MessagingService } from "@/modules/messaging/messaging.service";

const service = new MessagingService();

export const GET = withAudit(
  {
    category: "operations",
    action: "messages.list",
    resourceType: "message",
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
      const after = req.nextUrl.searchParams.get("after") || undefined;
      const limitParam = Number(req.nextUrl.searchParams.get("limit") || "50");
      const data = await service.listMessages({
        conversationId: id,
        userId: actor.userId,
        after,
        limit: Number.isFinite(limitParam) ? limitParam : 50,
      });
      return ok(data);
    } catch (error) {
      return fail(error);
    }
  }
);

export const POST = withAudit(
  {
    category: "operations",
    action: "messages.send",
    resourceType: "message",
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
      const body = await req.json();
      const message = await service.sendMessage({
        conversationId: id,
        senderUserId: actor.userId,
        senderRole: actor.role,
        rawInput: body,
      });
      return created({ message });
    } catch (error) {
      return fail(error);
    }
  }
);
