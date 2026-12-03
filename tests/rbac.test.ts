import { describe, expect, it, vi } from "vitest";
import {
  getExpectedRoleForPanel,
  isRoleAllowedForPanel,
  PANELS,
  ROLES,
} from "@/core/rbac/roles";

vi.mock("@/core/auth/auth", () => ({
  auth: {
    api: {
      getSession: vi.fn(),
    },
  },
}));

import { auth } from "@/core/auth/auth";
import { requirePanelAccess, requireRole } from "@/core/rbac/guard";
import { AppError } from "@/core/http/response";

describe("RBAC Panel Isolation", () => {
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
