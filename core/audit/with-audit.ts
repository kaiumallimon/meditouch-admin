import type { NextRequest, NextResponse } from "next/server";
import { auth } from "@/core/auth/auth";
import { resolveAdminRole } from "@/core/rbac/permissions";
import { ROLES, type AppRole } from "@/core/rbac/roles";
import { AuditService } from "@/modules/audit/audit.service";
import type {
  AuditActor,
  AuditCategory,
  AuditTarget,
} from "@/modules/audit/audit.types";

const auditService = new AuditService();

export interface AuditRouteOptions<TContext = unknown> {
  category: AuditCategory;
  action: string;
  resourceType?: string;
  getTargetId?: (req: NextRequest, context: TContext) => Promise<string | undefined> | string | undefined;
}

async function resolveActor(req: NextRequest): Promise<AuditActor> {
  try {
    const session = await auth.api.getSession({ headers: req.headers });
    if (!session?.user) return {};
    const user = session.user as {
      id: string;
      email?: string;
      role?: string;
      adminRole?: string;
    };
    const role = (user.role as AppRole) || ROLES.USER;
    return {
      userId: user.id,
      role,
      adminRole: role === ROLES.ADMIN ? resolveAdminRole(user.adminRole) : undefined,
      emailMasked: user.email,
    };
  } catch {
    return {};
  }
}

async function extractErrorCode(res: Response): Promise<string | undefined> {
  if (res.status < 400) return undefined;
  try {
    const clone = res.clone();
    const json = (await clone.json()) as { error?: { code?: string } };
    return json?.error?.code;
  } catch {
    return undefined;
  }
}

/**
 * Wraps a Next.js App Router API handler to record privacy-safe audit events
 * (actor, action, status, masked IP/email, latency) without blocking the response.
 */
export function withAudit<TContext = unknown>(
  options: AuditRouteOptions<TContext>,
  handler: (req: NextRequest, context: TContext) => Promise<NextResponse> | NextResponse
) {
  return async (req: NextRequest, context: TContext): Promise<NextResponse> => {
    const startedAt = performance.now();
    const res = await handler(req, context);
    const durationMs = performance.now() - startedAt;

    void (async () => {
      try {
        const [actor, errorCode, resourceId] = await Promise.all([
          resolveActor(req),
          extractErrorCode(res),
          options.getTargetId ? options.getTargetId(req, context) : undefined,
        ]);

        const target: AuditTarget | undefined =
          options.resourceType || resourceId
            ? {
                resourceType: options.resourceType,
                resourceId,
              }
            : undefined;

        const ip =
          req.headers.get("x-forwarded-for") ??
          req.headers.get("x-real-ip") ??
          undefined;

        await auditService.record({
          category: options.category,
          action: options.action,
          method: req.method,
          path: req.nextUrl.pathname,
          statusCode: res.status,
          actor,
          target,
          ip,
          userAgent: req.headers.get("user-agent"),
          durationMs,
          errorCode,
        });
      } catch {
        // Never allow audit logging to disrupt API requests
      }
    })();

    return res;
  };
}
