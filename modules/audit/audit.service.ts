import {
  maskEmail,
  maskIp,
  sanitizeMetadata,
  sanitizeUserAgent,
} from "./audit.privacy";
import { AuditRepository } from "./audit.repository";
import type {
  AuditActor,
  AuditCategory,
  AuditOutcome,
  AuditQueryParams,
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
  ip?: string | null;
  userAgent?: string | null;
  durationMs: number;
  errorCode?: string;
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
        userId: input.actor?.userId,
        role: input.actor?.role,
        adminRole: input.actor?.adminRole,
        emailMasked: input.actor?.emailMasked
          ? maskEmail(input.actor.emailMasked)
          : undefined,
      },
      target: input.target,
      ipMasked: maskIp(input.ip),
      userAgent: sanitizeUserAgent(input.userAgent),
      durationMs: Math.max(0, Math.round(input.durationMs)),
      errorCode: input.errorCode,
      metadata: sanitizeMetadata(input.metadata),
    });
  }

  async listPaginated(params: AuditQueryParams): Promise<PaginatedAuditResult> {
    const [paginated, stats] = await Promise.all([
      this.repo.findPaginated({
        ...params,
        search: params.search?.trim() || undefined,
      }),
      this.repo.getStats(),
    ]);
    return {
      ...paginated,
      stats,
    };
  }
}
