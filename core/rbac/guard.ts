import { headers } from "next/headers";
import { auth } from "@/core/auth/auth";
import { AppError } from "@/core/http/response";
import {
  getPermissionsForAdminRole,
  hasAdminPermission,
  resolveAdminRole,
  type AdminPermission,
} from "@/core/rbac/permissions";
import {
  type AdminRole,
  type AppRole,
  type PanelType,
  isRoleAllowedForPanel,
  ROLES,
} from "@/core/rbac/roles";

export interface AuthenticatedContext {
  userId: string;
  email: string;
  name: string;
  role: AppRole;
  adminRole?: AdminRole;
  permissions: AdminPermission[];
  image?: string | null;
}

/**
 * Verifies Better Auth session (cookie or Bearer token) and enforces role.
 * - For Flutter (`user` / `doctor`), enforces role-based authentication.
 * - For Admin Panel (`admin`), also resolves `adminRole` and RBAC permissions.
 */
export async function requireRole(
  requestHeaders: Headers,
  requiredRole: AppRole
): Promise<AuthenticatedContext> {
  const session = await auth.api.getSession({
    headers: requestHeaders,
  });

  if (!session || !session.user) {
    throw new AppError(401, "Authentication required", "UNAUTHORIZED");
  }

  const user = session.user as {
    id: string;
    email: string;
    name: string;
    role?: string;
    adminRole?: string;
    suspended?: boolean;
    image?: string | null;
  };

  if (user.suspended) {
    throw new AppError(
      403,
      "Your account has been suspended. Please contact an administrator.",
      "ACCOUNT_SUSPENDED"
    );
  }

  if (user.role !== requiredRole) {
    throw new AppError(
      403,
      `Forbidden: '${user.role ?? "unknown"}' role cannot access '${requiredRole}' resources`,
      "FORBIDDEN"
    );
  }

  const adminRole =
    requiredRole === ROLES.ADMIN ? resolveAdminRole(user.adminRole) : undefined;
  const permissions = adminRole ? getPermissionsForAdminRole(adminRole) : [];

  return {
    userId: user.id,
    email: user.email,
    name: user.name,
    role: requiredRole,
    adminRole,
    permissions,
    image: user.image,
  };
}

export async function requireAnyRole(
  requestHeaders: Headers,
  allowedRoles: readonly AppRole[]
): Promise<AuthenticatedContext> {
  const session = await auth.api.getSession({
    headers: requestHeaders,
  });

  if (!session || !session.user) {
    throw new AppError(401, "Authentication required", "UNAUTHORIZED");
  }

  const user = session.user as {
    id: string;
    email: string;
    name: string;
    role?: string;
    adminRole?: string;
    suspended?: boolean;
    image?: string | null;
  };

  if (user.suspended) {
    throw new AppError(
      403,
      "Your account has been suspended. Please contact an administrator.",
      "ACCOUNT_SUSPENDED"
    );
  }

  const matchedRole = allowedRoles.find((r) => r === user.role);
  if (!matchedRole) {
    throw new AppError(403, "Forbidden", "FORBIDDEN");
  }

  return {
    userId: user.id,
    email: user.email,
    name: user.name,
    role: matchedRole,
    permissions: [],
    image: user.image,
  };
}

/**
 * Enforces both Admin Panel authentication AND fine-grained RBAC permission.
 */
export async function requireAdminPermission(
  requestHeaders: Headers,
  permission: AdminPermission
): Promise<AuthenticatedContext> {
  const ctx = await requireRole(requestHeaders, ROLES.ADMIN);
  const adminRole = ctx.adminRole ?? resolveAdminRole(undefined);

  if (!hasAdminPermission(adminRole, permission)) {
    throw new AppError(
      403,
      `Forbidden: '${adminRole}' lacks permission '${permission}'`,
      "FORBIDDEN_PERMISSION"
    );
  }

  return ctx;
}

export async function requirePanelAccess(
  requestHeaders: Headers,
  panel: PanelType
): Promise<AuthenticatedContext> {
  const session = await auth.api.getSession({
    headers: requestHeaders,
  });

  if (!session || !session.user) {
    throw new AppError(401, "Authentication required", "UNAUTHORIZED");
  }

  const user = session.user as {
    id: string;
    email: string;
    name: string;
    role?: string;
    adminRole?: string;
    suspended?: boolean;
    image?: string | null;
  };

  if (user.suspended) {
    throw new AppError(
      403,
      "Your account has been suspended. Please contact an administrator.",
      "ACCOUNT_SUSPENDED"
    );
  }

  if (!isRoleAllowedForPanel(user.role, panel)) {
    throw new AppError(
      403,
      `Forbidden: '${user.role ?? "unknown"}' role is not permitted on '${panel}'`,
      "FORBIDDEN_PANEL"
    );
  }

  const adminRole =
    user.role === ROLES.ADMIN ? resolveAdminRole(user.adminRole) : undefined;
  const permissions = adminRole ? getPermissionsForAdminRole(adminRole) : [];

  return {
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role as AppRole,
    adminRole,
    permissions,
    image: user.image,
  };
}

/**
 * Server Component helper for Admin pages.
 */
export async function getAdminServerSession(): Promise<AuthenticatedContext | null> {
  try {
    const reqHeaders = await headers();
    return await requireRole(reqHeaders, ROLES.ADMIN);
  } catch {
    return null;
  }
}
