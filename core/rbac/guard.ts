import { headers } from "next/headers";
import { auth } from "@/core/auth/auth";
import { AppError } from "@/core/http/response";
import {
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
  image?: string | null;
}

/**
 * Verifies Better Auth session (cookie or Bearer token) and enforces RBAC role.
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

  const userRole = (session.user as { role?: string }).role;
  if (userRole !== requiredRole) {
    throw new AppError(
      403,
      `Forbidden: '${userRole ?? "unknown"}' role cannot access '${requiredRole}' resources`,
      "FORBIDDEN"
    );
  }

  return {
    userId: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role: requiredRole,
    image: session.user.image,
  };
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

  const userRole = (session.user as { role?: string }).role;
  if (!isRoleAllowedForPanel(userRole, panel)) {
    throw new AppError(
      403,
      `Forbidden: '${userRole ?? "unknown"}' role is not permitted on '${panel}'`,
      "FORBIDDEN_PANEL"
    );
  }

  return {
    userId: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role: userRole as AppRole,
    image: session.user.image,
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
