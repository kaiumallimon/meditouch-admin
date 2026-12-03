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

export type AuditSortOption = "newest" | "oldest" | "slowest";

export interface AuditQueryParams {
  page?: number;
  limit?: number;
  category?: AuditCategory;
  outcome?: AuditOutcome;
  search?: string;
  sort?: AuditSortOption;
}

export interface AuditActivityPoint {
  label: string;
  value: number;
}

export interface AuditDistributionItem {
  name: string;
  value: number;
  subtitle?: string;
}

export interface AuditStats {
  totalEvents: number;
  successCount: number;
  deniedCount: number;
  errorCount: number;
  activityOverTime: AuditActivityPoint[];
  eventDistribution: AuditDistributionItem[];
}

export interface PaginatedAuditResult {
  items: AuditLogEntity[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  stats: AuditStats;
}
