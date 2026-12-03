export type AuditCategory =
  | "auth"
  | "admin"
  | "doctor"
  | "user"
  | "operations"
  | "security";

export type AuditOutcome = "success" | "denied" | "error";

export interface AuditActor {
  userId?: string;
  role?: string;
  adminRole?: string;
  emailMasked?: string;
}

export interface AuditTarget {
  resourceType?: string;
  resourceId?: string;
}

export interface AuditLogEntity {
  id: string;
  timestamp: string;
  category: AuditCategory;
  action: string;
  method: string;
  path: string;
  statusCode: number;
  outcome: AuditOutcome;
  actor: AuditActor;
  target?: AuditTarget;
  ipMasked?: string;
  userAgent?: string;
  durationMs: number;
  errorCode?: string;
  metadata?: Record<string, unknown>;
}

export interface AuditQueryParams {
  page?: number;
  limit?: number;
  category?: AuditCategory;
  outcome?: AuditOutcome;
  search?: string;
}

export interface PaginatedAuditResult {
  items: AuditLogEntity[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
