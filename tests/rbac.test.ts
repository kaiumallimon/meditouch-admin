import { describe, expect, it, vi } from "vitest";
import {
  ADMIN_ROLES,
  getExpectedRoleForPanel,
  isRoleAllowedForPanel,
  PANELS,
  ROLES,
} from "@/core/rbac/roles";
import {
  ADMIN_PERMISSIONS,
  hasAdminPermission,
  resolveAdminRole,
} from "@/core/rbac/permissions";

vi.mock("@/core/auth/auth", () => ({
  auth: {
    api: {
      getSession: vi.fn(),
    },
  },
}));

import { auth } from "@/core/auth/auth";
import {
  requireAdminPermission,
  requirePanelAccess,
  requireRole,
} from "@/core/rbac/guard";
import { AppError } from "@/core/http/response";

describe("Panel Role-Based Authentication", () => {
  it("allows only admin on web_admin panel", () => {
    expect(isRoleAllowedForPanel(ROLES.ADMIN, PANELS.WEB_ADMIN)).toBe(true);
    expect(isRoleAllowedForPanel(ROLES.USER, PANELS.WEB_ADMIN)).toBe(false);
    expect(isRoleAllowedForPanel(ROLES.DOCTOR, PANELS.WEB_ADMIN)).toBe(false);
    expect(isRoleAllowedForPanel("unknown", PANELS.WEB_ADMIN)).toBe(false);
  });

  it("allows only user on flutter_user panel", () => {
    expect(isRoleAllowedForPanel(ROLES.USER, PANELS.FLUTTER_USER)).toBe(true);
    expect(isRoleAllowedForPanel(ROLES.ADMIN, PANELS.FLUTTER_USER)).toBe(false);
    expect(isRoleAllowedForPanel(ROLES.DOCTOR, PANELS.FLUTTER_USER)).toBe(false);
  });

  it("allows only doctor on flutter_doctor panel", () => {
    expect(isRoleAllowedForPanel(ROLES.DOCTOR, PANELS.FLUTTER_DOCTOR)).toBe(true);
    expect(isRoleAllowedForPanel(ROLES.ADMIN, PANELS.FLUTTER_DOCTOR)).toBe(false);
    expect(isRoleAllowedForPanel(ROLES.USER, PANELS.FLUTTER_DOCTOR)).toBe(false);
  });

  it("maps panels to expected roles", () => {
    expect(getExpectedRoleForPanel(PANELS.WEB_ADMIN)).toBe(ROLES.ADMIN);
    expect(getExpectedRoleForPanel(PANELS.FLUTTER_USER)).toBe(ROLES.USER);
    expect(getExpectedRoleForPanel(PANELS.FLUTTER_DOCTOR)).toBe(ROLES.DOCTOR);
  });

  it("rejects unauthenticated requests with 401", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValueOnce(null as never);
    await expect(requireRole(new Headers(), ROLES.ADMIN)).rejects.toMatchObject({
      statusCode: 401,
      code: "UNAUTHORIZED",
    });
  });

  it("rejects user role accessing admin API with 403", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValueOnce({
      user: { id: "u1", email: "u@test.com", name: "User", role: ROLES.USER },
      session: {},
    } as never);

    try {
      await requireRole(new Headers(), ROLES.ADMIN);
      expect.unreachable("Should have thrown 403");
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).statusCode).toBe(403);
    }
  });

  it("rejects doctor role accessing web_admin panel with 403", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValueOnce({
      user: { id: "d1", email: "d@test.com", name: "Doctor", role: ROLES.DOCTOR },
      session: {},
    } as never);

    await expect(
      requirePanelAccess(new Headers(), PANELS.WEB_ADMIN)
    ).rejects.toMatchObject({
      statusCode: 403,
      code: "FORBIDDEN_PANEL",
    });
  });
});

describe("Admin Panel Granular RBAC", () => {
  it("defaults legacy admin without adminRole to super_admin", () => {
    expect(resolveAdminRole(undefined)).toBe(ADMIN_ROLES.SUPER_ADMIN);
    expect(resolveAdminRole("invalid")).toBe(ADMIN_ROLES.SUPER_ADMIN);
  });

  it("enforces permission boundaries per admin role", () => {
    expect(
      hasAdminPermission(ADMIN_ROLES.SUPER_ADMIN, ADMIN_PERMISSIONS.ADMINS_WRITE)
    ).toBe(true);
    expect(
      hasAdminPermission(
        ADMIN_ROLES.OPERATIONS_ADMIN,
        ADMIN_PERMISSIONS.EMERGENCIES_WRITE
      )
    ).toBe(true);
    expect(
      hasAdminPermission(
        ADMIN_ROLES.OPERATIONS_ADMIN,
        ADMIN_PERMISSIONS.DOCTORS_WRITE
      )
    ).toBe(false);
    expect(
      hasAdminPermission(ADMIN_ROLES.STAFF_ADMIN, ADMIN_PERMISSIONS.DOCTORS_WRITE)
    ).toBe(true);
    expect(
      hasAdminPermission(ADMIN_ROLES.STAFF_ADMIN, ADMIN_PERMISSIONS.ADMINS_WRITE)
    ).toBe(false);
    expect(
      hasAdminPermission(
        ADMIN_ROLES.SUPPORT_ADMIN,
        ADMIN_PERMISSIONS.ORDERS_WRITE
      )
    ).toBe(false);
  });

  it("blocks operations_admin from admins:write with 403", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValueOnce({
      user: {
        id: "a2",
        email: "ops@test.com",
        name: "Ops",
        role: ROLES.ADMIN,
        adminRole: ADMIN_ROLES.OPERATIONS_ADMIN,
      },
      session: {},
    } as never);

    await expect(
      requireAdminPermission(new Headers(), ADMIN_PERMISSIONS.ADMINS_WRITE)
    ).rejects.toMatchObject({
      statusCode: 403,
      code: "FORBIDDEN_PERMISSION",
    });
  });

  it("allows operations_admin for emergencies:write", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValueOnce({
      user: {
        id: "a2",
        email: "ops@test.com",
        name: "Ops",
        role: ROLES.ADMIN,
        adminRole: ADMIN_ROLES.OPERATIONS_ADMIN,
      },
      session: {},
    } as never);

    const ctx = await requireAdminPermission(
      new Headers(),
      ADMIN_PERMISSIONS.EMERGENCIES_WRITE
    );
    expect(ctx.adminRole).toBe(ADMIN_ROLES.OPERATIONS_ADMIN);
  });
});
