import { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { presenceService } from "@/modules/messaging/presence.service";

const presenceSchema = z.object({
  isOnline: z.boolean().default(true),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAnyRole(req.headers, [
      ROLES.USER,
      ROLES.DOCTOR,
      ROLES.ADMIN,
    ]);
    const body = await req.json().catch(() => ({}));
    const input = presenceSchema.parse(body);
    const data = await presenceService.touchPresence({
      userId: actor.userId,
      role: actor.role,
      isOnline: input.isOnline,
    });
    return ok(data);
  } catch (error) {
    return fail(error);
  }
}
