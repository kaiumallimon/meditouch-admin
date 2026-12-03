import type { NextRequest } from "next/server";

export type GetAuditMode = "all" | "failures_only" | "skip";

export interface AuditPolicyConfig {
  /** Global switch for GET request auditing (default true). */
  auditGetEnabled: boolean;
  /** Default mode for GET routes that don't specify an override. */
  defaultGetMode: GetAuditMode;
  /** Burst deduplication window in ms for identical successful GETs (0 disables). */
  getDedupeWindowMs: number;
  /** Actions that default to failures_only to avoid self-referential audit noise. */
  failuresOnlyGetActions: ReadonlySet<string>;
}

export const DEFAULT_AUDIT_POLICY: AuditPolicyConfig = {
  auditGetEnabled: process.env.AUDIT_GET_ENABLED !== "false",
  defaultGetMode: "all",
  getDedupeWindowMs: 2000,
  failuresOnlyGetActions: new Set([
    "audit.list",
    "audit.read",
    "auth.me",
  ]),
};

/** Allowlisted non-PII query parameters safe to record on GET requests. */
const SAFE_GET_QUERY_PARAMS = new Set([
  "page",
  "limit",
  "sort",
  "role",
  "category",
  "outcome",
  "status",
  "specialization",
  "district",
  "panel",
  "dosageForm",
  "manufacturer",
  "rx",
  "stock",
  "minPrice",
  "maxPrice",
  "tz",
]);

/**
 * Determines whether a GET request should be audited based on policy and outcome.
 * Non-GET mutations and security denials (401/403) or errors (4xx/5xx) are
 * always audited unless the route explicitly sets `skip`.
 */
export function shouldAuditRequest(
  method: string,
  action: string,
  statusCode: number,
  overrideMode?: GetAuditMode,
  policy: AuditPolicyConfig = DEFAULT_AUDIT_POLICY
): boolean {
  if (method.toUpperCase() !== "GET") {
    return true;
  }
  if (!policy.auditGetEnabled) {
    return false;
  }

  const mode: GetAuditMode =
    overrideMode ??
    (policy.failuresOnlyGetActions.has(action)
      ? "failures_only"
      : policy.defaultGetMode);

  if (mode === "skip") return false;
  if (mode === "failures_only") return statusCode >= 400;
  return true;
}

/**
 * Extracts privacy-safe GET query metadata:
 * - Lists query parameter keys present
 * - Records boolean `hasSearch` instead of raw search text `q`
 * - Preserves only allowlisted pagination/filter values
 */
export function extractSafeGetMetadata(
  req: NextRequest
): Record<string, unknown> | undefined {
  const sp = req.nextUrl.searchParams;
  const queryKeys = Array.from(sp.keys());
  if (queryKeys.length === 0) return undefined;

  const meta: Record<string, unknown> = {
    queryKeys,
  };

  if (sp.has("q")) {
    meta.hasSearch = Boolean(sp.get("q")?.trim());
  }

  for (const key of SAFE_GET_QUERY_PARAMS) {
    const val = sp.get(key);
    if (val !== null && val !== "") {
      meta[key] = val.slice(0, 64);
    }
  }

  return meta;
}

/**
 * In-memory burst deduplicator for identical successful GET requests
 * (e.g. React StrictMode double mounts or rapid re-fetches).
 * Failures/denials (>= 400) are never deduplicated so every security event is kept.
 */
export class GetAuditDeduplicator {
  private readonly recent = new Map<string, number>();
  private readonly maxEntries = 500;

  shouldRecord(
    key: string,
    statusCode: number,
    windowMs: number,
    now = Date.now()
  ): boolean {
    if (statusCode >= 400 || windowMs <= 0) {
      return true;
    }

    const lastSeen = this.recent.get(key);
    if (lastSeen !== undefined && now - lastSeen < windowMs) {
      return false;
    }

    if (this.recent.size >= this.maxEntries) {
      // Evict oldest entry
      const firstKey = this.recent.keys().next().value;
      if (firstKey !== undefined) {
        this.recent.delete(firstKey);
      }
    }
    this.recent.set(key, now);
    return true;
  }

  clear(): void {
    this.recent.clear();
  }
}
