import crypto from "crypto";
import type { AuditClientInfo } from "./audit.types";

const SENSITIVE_KEY_PATTERNS = [
  "password",
  "passwd",
  "pwd",
  "hash",
  "token",
  "secret",
  "cookie",
  "authorization",
  "apikey",
  "api_key",
  "sessionid",
  "session_id",
  "mfa",
  "recovery",
  "otp",
  "pin",
  "ssn",
  "creditcard",
  "cardnumber",
  "cvv",
  "phone",
  "dob",
  "address",
  "degrees",
  "licenseid",
  "image",
];

const MAX_DEPTH = 6;
const MAX_ARRAY_ITEMS = 25;

function isSensitiveKey(key: string): boolean {
  const lower = key.toLowerCase();
  return SENSITIVE_KEY_PATTERNS.some((pattern) => lower.includes(pattern));
}

function redactInlineSecrets(value: string): string {
  // Redact Bearer tokens or JWT-shaped strings
  if (/^bearer\s+\S+/i.test(value)) return "Bearer [REDACTED]";
  if (/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value)) {
    return "[REDACTED_JWT]";
  }
  return value.slice(0, 200);
}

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
 * Masks a session identifier so only the last 6 characters remain visible.
 */
export function maskSessionId(sessionId?: string | null): string | undefined {
  if (!sessionId || typeof sessionId !== "string") return undefined;
  const trimmed = sessionId.trim();
  if (trimmed.length <= 6) return "••••••";
  return `••••${trimmed.slice(-6)}`;
}

/**
 * Masks client IP for privacy:
 * - IPv4: zeroes last octet (`192.168.1.xxx`)
 * - IPv6 / other: short SHA-256 hash prefix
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
  const cleaned = ua.trim().slice(0, 256);
  return cleaned || undefined;
}

/**
 * Lightweight, dependency-free User-Agent parser returning browser, OS, and device type.
 * Returns undefined if no User-Agent string is available.
 */
export function parseUserAgentSummary(
  ua?: string | null
): AuditClientInfo | undefined {
  if (!ua || typeof ua !== "string" || !ua.trim()) return undefined;
  const s = ua;

  let browser = "Unknown";
  if (/Edg\//i.test(s)) browser = "Microsoft Edge";
  else if (/OPR\/|Opera/i.test(s)) browser = "Opera";
  else if (/Chrome\//i.test(s) && !/Edg\//i.test(s)) browser = "Chrome";
  else if (/Firefox\//i.test(s)) browser = "Firefox";
  else if (/Safari\//i.test(s) && !/Chrome\//i.test(s)) browser = "Safari";
  else if (/curl\//i.test(s)) browser = "cURL";
  else if (/Dart\//i.test(s)) browser = "Flutter / Dart";
  else if (/node|undici/i.test(s)) browser = "Node.js Client";

  let os = "Unknown";
  if (/Windows NT/i.test(s)) os = "Windows";
  else if (/Mac OS X|Macintosh/i.test(s) && !/iPhone|iPad/i.test(s)) os = "macOS";
  else if (/Android/i.test(s)) os = "Android";
  else if (/iPhone|iPad|iPod/i.test(s)) os = "iOS";
  else if (/Linux/i.test(s)) os = "Linux";

  let deviceType: AuditClientInfo["deviceType"] = "Desktop";
  if (/bot|crawler|spider|headless/i.test(s)) deviceType = "Bot";
  else if (/iPad|Tablet/i.test(s)) deviceType = "Tablet";
  else if (/Mobi|Android|iPhone|Dart/i.test(s)) deviceType = "Mobile";
  else if (os === "Unknown" && browser === "Unknown") deviceType = "Unknown";

  return { browser, os, deviceType };
}

function redactRecursive(val: unknown, depth: number): unknown {
  if (val === null || val === undefined) return val;
  if (typeof val === "string") return redactInlineSecrets(val);
  if (typeof val === "number" || typeof val === "boolean") return val;

  if (depth >= MAX_DEPTH) return "[MAX_DEPTH]";

  if (Array.isArray(val)) {
    return val.slice(0, MAX_ARRAY_ITEMS).map((item) => redactRecursive(item, depth + 1));
  }

  if (typeof val === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (isSensitiveKey(k)) {
        out[k] = "[REDACTED]";
      } else if (k.toLowerCase().includes("email") && typeof v === "string") {
        out[k] = maskEmail(v);
      } else {
        out[k] = redactRecursive(v, depth + 1);
      }
    }
    return out;
  }

  return String(val);
}

/**
 * Recursively redacts sensitive fields and masks emails from arbitrary metadata
 * objects before storage or API serialization.
 */
export function sanitizeMetadata(
  input?: Record<string, unknown>
): Record<string, unknown> | undefined {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return undefined;
  }
  const sanitized = redactRecursive(input, 0) as Record<string, unknown>;
  return Object.keys(sanitized).length > 0 ? sanitized : undefined;
}
