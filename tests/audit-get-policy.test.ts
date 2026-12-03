import { NextRequest, NextResponse } from "next/server";
import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_AUDIT_POLICY,
  extractSafeGetMetadata,
  GetAuditDeduplicator,
  shouldAuditRequest,
} from "@/core/audit/audit-policy";
import { withAudit } from "@/core/audit/with-audit";
import { formatAuditActionLabel } from "@/modules/audit/audit.labels";
import type { RecordAuditInput } from "@/modules/audit/audit.service";

function makeRequest(url: string, headers: Record<string, string> = {}) {
  return new NextRequest(url, { method: "GET", headers });
}

describe("Intelligent GET Request Auditing", () => {
  it("evaluates GET audit policy for all, failures_only, and skip modes", () => {
    expect(shouldAuditRequest("GET", "doctors.list", 200)).toBe(true);
    expect(shouldAuditRequest("GET", "audit.list", 200)).toBe(false);
    expect(shouldAuditRequest("GET", "audit.list", 403)).toBe(true);
    expect(shouldAuditRequest("GET", "auth.me", 401)).toBe(true);
    expect(shouldAuditRequest("GET", "doctors.list", 200, "skip")).toBe(false);
    expect(
      shouldAuditRequest("GET", "doctors.list", 200, undefined, {
        ...DEFAULT_AUDIT_POLICY,
        auditGetEnabled: false,
      })
    ).toBe(false);
    // Mutations are always audited
    expect(shouldAuditRequest("POST", "doctors.create", 201)).toBe(true);
  });

  it("extracts safe GET metadata without leaking raw search queries", () => {
    const req = makeRequest(
      "http://localhost:3000/api/v1/admin/doctors?page=2&limit=25&q=alice@secret.com&specialization=Cardiology"
    );
    const meta = extractSafeGetMetadata(req);
    expect(meta).toBeDefined();
    expect(meta?.hasSearch).toBe(true);
    expect(meta?.page).toBe("2");
    expect(meta?.limit).toBe("25");
    expect(meta?.specialization).toBe("Cardiology");
    expect(JSON.stringify(meta)).not.toContain("alice@secret.com");
  });

  it("deduplicates burst identical successful GETs but never suppresses failures", () => {
    const deduper = new GetAuditDeduplicator();
    const key = "usr_1:GET:/api/v1/admin/doctors:?page=1:200";
    expect(deduper.shouldRecord(key, 200, 2000, 1000)).toBe(true);
    expect(deduper.shouldRecord(key, 200, 2000, 1500)).toBe(false);
    expect(deduper.shouldRecord(key, 200, 2000, 3500)).toBe(true);

    // Failures/denials are never suppressed
    const errKey = "anon:GET:/api/v1/admin/doctors:?page=1:403";
    expect(deduper.shouldRecord(errKey, 403, 2000, 1000)).toBe(true);
    expect(deduper.shouldRecord(errKey, 403, 2000, 1100)).toBe(true);
  });

  it("audits authenticated and anonymous GET requests via withAudit without duplicates", async () => {
    const recorded: RecordAuditInput[] = [];
    const auditService = {
      record: vi.fn(async (input: RecordAuditInput) => {
        recorded.push(input);
      }),
    };
    const deduplicator = new GetAuditDeduplicator();

    const handler = withAudit<unknown>(
      {
        category: "doctor",
        action: "doctors.list",
        resourceType: "doctor",
        deps: {
          auditService,
          deduplicator,
          resolveActor: async (req) =>
            req.headers.get("x-test-auth") === "1"
              ? {
                  type: "authenticated",
                  userId: "usr_admin",
                  role: "admin",
                  emailMasked: "admin@meditouch.com",
                }
              : { type: "anonymous" },
        },
      },
      async (req) => {
        if (req.headers.get("x-test-auth") !== "1") {
          return NextResponse.json(
            { success: false, error: { code: "UNAUTHORIZED" } },
            { status: 401 }
          );
        }
        return NextResponse.json({ success: true }, { status: 200 });
      }
    );

    // 1. Anonymous denied GET -> recorded with securityContext
    const anonReq = makeRequest("http://localhost:3000/api/v1/admin/doctors?page=1");
    const anonRes = await handler(anonReq, {});
    expect(anonRes.status).toBe(401);

    // 2. Authenticated GET -> recorded
    const authReq = makeRequest("http://localhost:3000/api/v1/admin/doctors?page=1&q=john", {
      "x-test-auth": "1",
      "user-agent": "Mozilla/5.0 Chrome/131.0",
    });
    const authRes = await handler(authReq, {});
    expect(authRes.status).toBe(200);

    // 3. Same request object passed again -> prevented by WeakSet per-request guard
    await handler(authReq, {});

    // Wait for non-blocking microtasks
    await new Promise((r) => setTimeout(r, 20));

    expect(recorded).toHaveLength(2);
    const anonEvent = recorded.find((r) => r.statusCode === 401)!;
    const authEvent = recorded.find((r) => r.statusCode === 200)!;

    expect(anonEvent).toBeDefined();
    expect(anonEvent.actor?.type).toBe("anonymous");
    expect(anonEvent.errorCode).toBe("UNAUTHORIZED");
    expect(anonEvent.securityContext?.authOutcome).toBe("denied");

    expect(authEvent).toBeDefined();
    expect(authEvent.actor?.type).toBe("authenticated");
    expect(authEvent.actor?.userId).toBe("usr_admin");
    expect(authEvent.requestMeta?.hasSearch).toBe(true);
    expect(JSON.stringify(authEvent.requestMeta)).not.toContain("john");
  });

  it("formats human-readable labels while supporting fallback formatting", () => {
    expect(formatAuditActionLabel("doctors.list")).toBe(
      "Viewed Doctors Directory"
    );
    expect(formatAuditActionLabel("auth.login")).toBe("User Sign-In");
    expect(formatAuditActionLabel("billing.invoice_export")).toBe(
      "Billing Invoice Export"
    );
  });
});
