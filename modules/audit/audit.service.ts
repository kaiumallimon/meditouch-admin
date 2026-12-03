import { ADMIN_PERMISSIONS, type AdminPermission } from "@/core/rbac/permissions";
import {
  maskEmail,
  maskIp,
  maskSessionId,
  parseUserAgentSummary,
  sanitizeMetadata,
  sanitizeUserAgent,
} from "./audit.privacy";
import { AuditRepository } from "./audit.repository";
import type {
  AuditActor,
  AuditCategory,
  AuditLogEntity,
  AuditOutcome,
  AuditQueryParams,
  AuditSecurityContext,
  AuditTarget,
  PaginatedAuditResult,
} from "./audit.types";

export interface RecordAuditInput {
  category: AuditCategory;
  action: string;
  method: string;
  path: string;
  statusCode: number;
  actor?: AuditActor;
  target?: AuditTarget;
  requestId?: string;
  ip?: string | null;
  userAgent?: string | null;
  securityContext?: AuditSecurityContext;
  durationMs: number;
  errorCode?: string;
  requestMeta?: Record<string, unknown>;
  responseMeta?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

function resolveOutcome(statusCode: number): AuditOutcome {
  if (statusCode === 401 || statusCode === 403) return "denied";
  if (statusCode >= 400) return "error";
  return "success";
}

export class AuditService {
  constructor(private readonly repo = new AuditRepository()) {}

  async record(input: RecordAuditInput): Promise<void> {
    const now = new Date();
    const sanitizedUa = sanitizeUserAgent(input.userAgent);
    const actorType =
      input.actor?.type ??
      (input.actor?.userId ? "authenticated" : "anonymous");

    await this.repo.insert({
      timestamp: now.toISOString(),
      createdAtDate: now,
      category: input.category,
      action: input.action,
      method: input.method,
      path: input.path,
      statusCode: input.statusCode,
      outcome: resolveOutcome(input.statusCode),
      actor: {
        type: actorType,
        name: input.actor?.name ? input.actor.name.slice(0, 80) : undefined,
        userId: input.actor?.userId,
        role: input.actor?.role,
        adminRole: input.actor?.adminRole,
        emailMasked: input.actor?.emailMasked
          ? maskEmail(input.actor.emailMasked)
          : undefined,
        sessionIdMasked: input.actor?.sessionIdMasked
          ? maskSessionId(input.actor.sessionIdMasked)
          : undefined,
      },
      target: input.target,
      requestId: input.requestId,
      ipMasked: maskIp(input.ip),
      userAgent: sanitizedUa,
      clientInfo: parseUserAgentSummary(sanitizedUa),
      securityContext: input.securityContext,
      durationMs: Math.max(0, Math.round(input.durationMs)),
      errorCode: input.errorCode,
      requestMeta: sanitizeMetadata(input.requestMeta),
      responseMeta: sanitizeMetadata(input.responseMeta),
      metadata: sanitizeMetadata(input.metadata),
    });
  }

  /**
   * Projects an audit log record according to the viewer's RBAC permissions
   * and re-applies recursive server-side redaction as defense-in-depth.
   */
  projectForViewer(
    log: AuditLogEntity,
    viewerPermissions: AdminPermission[]
  ): AuditLogEntity {
    const perms = new Set(viewerPermissions);
    const canViewAdminIdentifiers = perms.has(ADMIN_PERMISSIONS.ADMINS_READ);
    const canViewUserIdentifiers =
      canViewAdminIdentifiers || perms.has(ADMIN_PERMISSIONS.USERS_READ);

    return {
      ...log,
      actor: {
        type: log.actor.type ?? (log.actor.userId ? "authenticated" : "anonymous"),
        name: log.actor.name,
        emailMasked: log.actor.emailMasked
          ? maskEmail(log.actor.emailMasked)
          : undefined,
        role: log.actor.role,
        adminRole: log.actor.adminRole,
        userId: canViewUserIdentifiers ? log.actor.userId : undefined,
        sessionIdMasked: canViewAdminIdentifiers
          ? log.actor.sessionIdMasked
          : undefined,
      },
      userAgent: canViewAdminIdentifiers ? log.userAgent : undefined,
      requestMeta: sanitizeMetadata(log.requestMeta),
      responseMeta: sanitizeMetadata(log.responseMeta),
      metadata: sanitizeMetadata(log.metadata),
    };
  }

  async getById(
    id: string,
    viewerPermissions: AdminPermission[]
  ): Promise<AuditLogEntity | null> {
    const log = await this.repo.findById(id);
    if (!log) return null;
    return this.projectForViewer(log, viewerPermissions);
  }

  async listPaginated(
    params: AuditQueryParams,
    viewerPermissions: AdminPermission[] = []
  ): Promise<PaginatedAuditResult> {
    const [paginated, stats] = await Promise.all([
      this.repo.findPaginated({
        ...params,
        search: params.search?.trim() || undefined,
      }),
      this.repo.getStats(params.tz),
    ]);

    return {
      ...paginated,
      items: paginated.items.map((item) =>
        this.projectForViewer(item, viewerPermissions)
      ),
      stats,
    };
  }
}
