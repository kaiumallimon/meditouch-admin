import { describe, expect, it } from "vitest";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import {
  maskEmail,
  maskIp,
  maskSessionId,
  parseUserAgentSummary,
  sanitizeMetadata,
} from "@/modules/audit/audit.privacy";
import { AuditService } from "@/modules/audit/audit.service";
import type { AuditLogEntity } from "@/modules/audit/audit.types";

describe("Audit Privacy & Redaction", () => {
  it("recursively redacts sensitive keys, nested secrets, and inline tokens", () => {
    const input = {
      statusCode: 200,
      email: "alice@meditouch.com",
      nested: {
        password: "super-secret-password",
        apiKey: "sk_live_123456",
        mfaSecret: "JBSWY3DPEHPK3PXP",
        recoveryCodes: ["code-1", "code-2"],
        authHeader: "Bearer my.secret.token",
        jwt: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMifQ.signature",
        safeField: "ok",
      },
      items: [{ accessToken: "tok_123", label: "keep-me" }],
    };

    const result = sanitizeMetadata(input);
    expect(result).toBeDefined();
    expect(result?.email).toBe("a***@meditouch.com");
    const nested = result?.nested as Record<string, unknown>;
    expect(nested.password).toBe("[REDACTED]");
    expect(nested.apiKey).toBe("[REDACTED]");
    expect(nested.mfaSecret).toBe("[REDACTED]");
    expect(nested.recoveryCodes).toBe("[REDACTED]");
    expect(nested.authHeader).toBe("Bearer [REDACTED]");
    expect(nested.jwt).toBe("[REDACTED_JWT]");
    expect(nested.safeField).toBe("ok");
    const items = result?.items as Array<Record<string, unknown>>;
    expect(items[0].accessToken).toBe("[REDACTED]");
    expect(items[0].label).toBe("keep-me");
  });

  it("masks emails, IPv4, IPv6, and session IDs", () => {
    expect(maskEmail("kalim@meditouch.io")).toBe("k***@meditouch.io");
    expect(maskIp("192.168.10.42")).toBe("192.168.10.xxx");
    expect(maskIp("2001:0db8:85a3::8a2e:0370:7334")).toMatch(/^ip:[a-f0-9]{12}$/);
    expect(maskSessionId("sess_1234567890abcdef")).toBe("••••abcdef");
  });

  it("parses User-Agent summary accurately and returns undefined when absent", () => {
    expect(parseUserAgentSummary(undefined)).toBeUndefined();
    expect(
      parseUserAgentSummary(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"
      )
    ).toEqual({
      browser: "Chrome",
      os: "Windows",
      deviceType: "Desktop",
    });
    expect(parseUserAgentSummary("Dart/3.5 (dart:io) Android")).toEqual({
      browser: "Flutter / Dart",
      os: "Android",
      deviceType: "Mobile",
    });
  });

  it("enforces RBAC DTO projection and preserves anonymous actors without inventing identity", () => {
    const service = new AuditService();
    const rawLog: AuditLogEntity = {
      id: "675000000000000000000001",
      timestamp: "2026-12-03T12:00:00.000Z",
      category: "auth",
      action: "auth.login",
      method: "POST",
      path: "/api/v1/auth/login",
      statusCode: 401,
      outcome: "denied",
      actor: {
        type: "anonymous",
      },
      userAgent: "Mozilla/5.0 Chrome/131.0",
      durationMs: 12,
      metadata: { password: "leaked" },
    };

    const restricted = service.projectForViewer(
      {
        ...rawLog,
        actor: {
          type: "authenticated",
          userId: "usr_123",
          sessionIdMasked: "••••abcdef",
        },
      },
      [ADMIN_PERMISSIONS.ANALYTICS_READ]
    );
    expect(restricted.actor.userId).toBeUndefined();
    expect(restricted.actor.sessionIdMasked).toBeUndefined();
    expect(restricted.userAgent).toBeUndefined();

    const authorized = service.projectForViewer(rawLog, [
      ADMIN_PERMISSIONS.ADMINS_READ,
    ]);
    expect(authorized.actor.type).toBe("anonymous");
    expect(authorized.actor.userId).toBeUndefined();
    expect(authorized.metadata?.password).toBe("[REDACTED]");
  });
});
