export type AuditCategory =
  | "auth"
  | "admin"
  | "doctor"
  | "user"
  | "operations"
  | "security";

export type AuditOutcome = "success" | "denied" | "error";

export type AuditActorType = "authenticated" | "anonymous" | "system";

export interface AuditActor {
  type?: AuditActorType;
  name?: string;
  userId?: string;
  role?: string;
  adminRole?: string;
  emailMasked?: string;
  sessionIdMasked?: string;
}

export interface AuditTarget {
  resourceType?: string;
  resourceId?: string;
}

export interface AuditClientInfo {
  browser?: string;
  os?: string;
  deviceType?: "Desktop" | "Mobile" | "Tablet" | "Bot" | "Unknown";
}

export interface AuditSecurityContext {
  authOutcome?: "authenticated" | "failed" | "denied";
  sessionCreated?: boolean;
  failureReason?: string;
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
  requestId?: string;
  ipMasked?: string;
  userAgent?: string;
  clientInfo?: AuditClientInfo;
  securityContext?: AuditSecurityContext;
  durationMs: number;
  errorCode?: string;
  requestMeta?: Record<string, unknown>;
  responseMeta?: Record<string, unknown>;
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
  tz?: string;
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
