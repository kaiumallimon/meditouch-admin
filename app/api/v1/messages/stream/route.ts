import { NextRequest } from "next/server";
import { fail } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { messagingBroker } from "@/modules/messaging/messaging.broker";
import { MessagingService } from "@/modules/messaging/messaging.service";

export const dynamic = "force-dynamic";

const service = new MessagingService();

export async function GET(req: NextRequest) {
  try {
    const actor = await requireAnyRole(req.headers, [
      ROLES.USER,
      ROLES.DOCTOR,
    ]);
    const partnerIds = await service.getPartnerUserIds(
      actor.userId,
      actor.role
    );

    const encoder = new TextEncoder();
    let unsubscribe: (() => void) | null = null;
    let heartbeat: ReturnType<typeof setInterval> | null = null;

    const stream = new ReadableStream({
      start(controller) {
        const send = (event: string, data: unknown) => {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        };

        send("connected", { userId: actor.userId, role: actor.role });

        unsubscribe = messagingBroker.subscribe(
          actor.userId,
          (ev) => {
            send(ev.type, ev.payload);
          },
          (isOnline, lastSeenAt) => {
            messagingBroker.publishToUsers(partnerIds, {
              type: "presence.updated",
              payload: {
                userId: actor.userId,
                isOnline,
                lastSeenAt,
              },
            });
          }
        );

        heartbeat = setInterval(() => {
          try {
            controller.enqueue(encoder.encode(`: ping\n\n`));
          } catch {
            // Stream closed
          }
        }, 25000);

        req.signal.addEventListener("abort", () => {
          if (heartbeat) clearInterval(heartbeat);
          if (unsubscribe) unsubscribe();
          try {
            controller.close();
          } catch {
            // Already closed
          }
        });
      },
      cancel() {
        if (heartbeat) clearInterval(heartbeat);
        if (unsubscribe) unsubscribe();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    return fail(error);
  }
}
