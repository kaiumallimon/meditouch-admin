import crypto from "crypto";
import type { NextRequest, NextResponse } from "next/server";
import { auth } from "@/core/auth/auth";
import { resolveAdminRole } from "@/core/rbac/permissions";
import { ROLES, type AppRole } from "@/core/rbac/roles";
import { AuditService } from "@/modules/audit/audit.service";
import type {
  AuditActor,
  AuditCategory,
  AuditSecurityContext,
  AuditTarget,
} from "@/modules/audit/audit.types";
import {
  DEFAULT_AUDIT_POLICY,
  extractSafeGetMetadata,
  GetAuditDeduplicator,
  shouldAuditRequest,
  type AuditPolicyConfig,
  type GetAuditMode,
} from "./audit-policy";

const defaultAuditService = new AuditService();
const defaultDeduplicator = new GetAuditDeduplicator();
const auditedRequests = new WeakSet<NextRequest>();

export interface AuditRouteOptions<TContext = unknown> {
  category: AuditCategory;
  action: string;
  resourceType?: string;
  /** Override GET auditing mode for this route ("all" | "failures_only" | "skip"). */
  getAuditMode?: GetAuditMode;
  getTargetId?: (
    req: NextRequest,
    context: TContext
  ) => Promise<string | undefined> | string | undefined;
  /** Optional dependency overrides (primarily for testing). */
  deps?: {
    auditService?: Pick<AuditService, "record">;
    policy?: AuditPolicyConfig;
    deduplicator?: GetAuditDeduplicator;
    resolveActor?: (req: NextRequest) => Promise<AuditActor>;
  };
}

async function defaultResolveActor(req: NextRequest): Promise<AuditActor> {
  try {
    const session = await auth.api.getSession({ headers: req.headers });
    if (!session?.user) {
      return { type: "anonymous" };
    }
    const user = session.user as {
      id: string;
      name?: string;
      email?: string;
      role?: string;
      adminRole?: string;
    };
    const role = (user.role as AppRole) || ROLES.USER;
    return {
      type: "authenticated",
      name: user.name,
      userId: user.id,
      role,
      adminRole:
        role === ROLES.ADMIN ? resolveAdminRole(user.adminRole) : undefined,
      emailMasked: user.email,
      sessionIdMasked: session.session?.id,
    };
  } catch {
    return { type: "anonymous" };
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

function buildSecurityContext(
  category: AuditCategory,
  action: string,
  statusCode: number,
  actor: AuditActor,
  errorCode?: string
): AuditSecurityContext | undefined {
  if (
    category !== "auth" &&
    category !== "security" &&
    statusCode !== 401 &&
    statusCode !== 403
  ) {
    return undefined;
  }

  const authOutcome: AuditSecurityContext["authOutcome"] =
    statusCode === 401 || statusCode === 403
      ? "denied"
      : statusCode >= 400
        ? "failed"
        : actor.type === "authenticated" ||
            action === "auth.login" ||
            action === "auth.register"
          ? "authenticated"
          : undefined;

  const sessionCreated =
    (action === "auth.login" || action === "auth.register") &&
    statusCode >= 200 &&
    statusCode < 300
      ? true
      : action === "auth.login" && statusCode >= 400
        ? false
        : undefined;

  if (!authOutcome && sessionCreated === undefined && !errorCode) {
    return undefined;
  }

  return {
    authOutcome,
    sessionCreated,
    failureReason: errorCode,
  };
}

/**
 * Wraps a Next.js App Router API handler to record privacy-safe audit events
 * (actor, action, status, masked IP/email/session, latency) with centralized
 * configurable GET policy and deduplication, without blocking the response.
 */
export function withAudit<TContext = unknown>(
  options: AuditRouteOptions<TContext>,
  handler: (
    req: NextRequest,
    context: TContext
  ) => Promise<NextResponse> | NextResponse
) {
  return async (req: NextRequest, context: TContext): Promise<NextResponse> => {
    const startedAt = performance.now();
    const res = await handler(req, context);
    const durationMs = performance.now() - startedAt;

    // Prevent duplicate audit records if a request is wrapped more than once
    if (auditedRequests.has(req)) {
      return res;
    }
    auditedRequests.add(req);

    const policy = options.deps?.policy ?? DEFAULT_AUDIT_POLICY;
    if (
      !shouldAuditRequest(
        req.method,
        options.action,
        res.status,
        options.getAuditMode,
        policy
      )
    ) {
      return res;
    }

    const auditService = options.deps?.auditService ?? defaultAuditService;
    const deduplicator = options.deps?.deduplicator ?? defaultDeduplicator;
    const resolveActorFn = options.deps?.resolveActor ?? defaultResolveActor;

    const persistAudit = async () => {
      try {
        const [actor, errorCode, resourceId] = await Promise.all([
          resolveActorFn(req),
          extractErrorCode(res),
          options.getTargetId ? options.getTargetId(req, context) : undefined,
        ]);

        if (req.method.toUpperCase() === "GET") {
          const actorKey = actor.userId ?? "anonymous";
          const dedupeKey = `${actorKey}:${req.method}:${req.nextUrl.pathname}:${req.nextUrl.search}:${res.status}`;
          if (
            !deduplicator.shouldRecord(
              dedupeKey,
              res.status,
              policy.getDedupeWindowMs
            )
          ) {
            return;
          }
        }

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

        const requestId =
          req.headers.get("x-request-id") ??
          req.headers.get("x-vercel-id") ??
          crypto.randomUUID();

        const requestMeta = extractSafeGetMetadata(req);

        const responseMeta: Record<string, unknown> = {
          statusCode: res.status,
          contentType: res.headers.get("content-type") ?? undefined,
          ...(errorCode ? { errorCode } : {}),
        };

        await auditService.record({
          category: options.category,
          action: options.action,
          method: req.method,
          path: req.nextUrl.pathname,
          statusCode: res.status,
          actor,
          target,
          requestId,
          ip,
          userAgent: req.headers.get("user-agent"),
          securityContext: buildSecurityContext(
            options.category,
            options.action,
            res.status,
            actor,
            errorCode
          ),
          durationMs,
          errorCode,
          requestMeta,
          responseMeta,
        });
      } catch {
        // Never allow audit logging to disrupt API requests
      }
    };

    void persistAudit();

    return res;
  };
}
