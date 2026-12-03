import crypto from "crypto";

const SENSITIVE_KEYS = new Set([
  "password",
  "newpassword",
  "currentpassword",
  "temporarypassword",
  "token",
  "sessiontoken",
  "resettoken",
  "otp",
  "secret",
  "cookie",
  "authorization",
  "phone",
  "dob",
  "address",
  "degrees",
  "licenseid",
  "image",
]);

/**
 * Masks an email address so domain/prefix remain identifiable for security
 * triage without exposing the full address (e.g. `j***@example.com`).
 */
export function maskEmail(email?: string | null): string | undefined {
  if (!email || typeof email !== "string") return undefined;
  const trimmed = email.trim();
  const atIdx = trimmed.indexOf("@");
  if (atIdx <= 0) return "***";
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);
  return `${local[0]}***@${domain}`;
}

/**
 * Masks client IP for privacy:
 * - IPv4: zeroes last octet (`192.168.1.xxx`)
 * - IPv6 / other: short salted SHA-256 hash prefix
 */
export function maskIp(ip?: string | null): string | undefined {
  if (!ip || typeof ip !== "string") return undefined;
  const first = ip.split(",")[0]?.trim();
  if (!first) return undefined;

  const ipv4Match = first.match(/^(\d{1,3}\.\d{1,3}\.\d{1,3})\.\d{1,3}$/);
  if (ipv4Match) {
    return `${ipv4Match[1]}.xxx`;
  }

  const hash = crypto
    .createHash("sha256")
    .update(first)
    .digest("hex")
    .slice(0, 12);
  return `ip:${hash}`;
}

export function sanitizeUserAgent(ua?: string | null): string | undefined {
  if (!ua || typeof ua !== "string") return undefined;
  return ua.trim().slice(0, 120) || undefined;
}

/**
 * Strips sensitive fields and masks emails from arbitrary metadata objects
 * before writing to `audit_logs`.
 */
export function sanitizeMetadata(
  input?: Record<string, unknown>
): Record<string, unknown> | undefined {
  if (!input || typeof input !== "object") return undefined;
  const out: Record<string, unknown> = {};

  for (const [key, val] of Object.entries(input)) {
    const lower = key.toLowerCase();
    if (SENSITIVE_KEYS.has(lower)) {
      out[key] = "[REDACTED]";
      continue;
    }
    if (lower.includes("email") && typeof val === "string") {
      out[key] = maskEmail(val);
      continue;
    }
    if (
      typeof val === "string" ||
      typeof val === "number" ||
      typeof val === "boolean"
    ) {
      out[key] = typeof val === "string" ? val.slice(0, 120) : val;
    } else if (Array.isArray(val)) {
      out[key] = `[array:${val.length}]`;
    }
  }

  return Object.keys(out).length > 0 ? out : undefined;
}
