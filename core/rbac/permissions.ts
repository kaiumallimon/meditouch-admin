import { ADMIN_ROLES, isValidAdminRole, type AdminRole } from "./roles";

export const ADMIN_PERMISSIONS = {
  ANALYTICS_READ: "analytics:read",
  EMERGENCIES_READ: "emergencies:read",
  EMERGENCIES_WRITE: "emergencies:write",
  ORDERS_READ: "orders:read",
  ORDERS_WRITE: "orders:write",
  DOCTORS_READ: "doctors:read",
  DOCTORS_WRITE: "doctors:write",
  DOCTORS_DELETE: "doctors:delete",
  EMERGENCY_DOCTORS_READ: "emergency_doctors:read",
  EMERGENCY_DOCTORS_WRITE: "emergency_doctors:write",
  EMERGENCY_DOCTORS_DELETE: "emergency_doctors:delete",
  NURSES_READ: "nurses:read",
  NURSES_WRITE: "nurses:write",
  NURSES_DELETE: "nurses:delete",
  AGENTS_READ: "agents:read",
  AGENTS_WRITE: "agents:write",
  AGENTS_DELETE: "agents:delete",
  ADMINS_READ: "admins:read",
  ADMINS_WRITE: "admins:write",
  ADMINS_DELETE: "admins:delete",
  USERS_READ: "users:read",
  USERS_DELETE: "users:delete",
  MEDICINES_READ: "medicines:read",
  MEDICINES_WRITE: "medicines:write",
  MEDIA_UPLOAD: "media:upload",
} as const;

export type AdminPermission =
  (typeof ADMIN_PERMISSIONS)[keyof typeof ADMIN_PERMISSIONS];

const ALL_PERMISSIONS = Object.values(ADMIN_PERMISSIONS);

export const ADMIN_ROLE_PERMISSIONS: Record<AdminRole, AdminPermission[]> = {
  [ADMIN_ROLES.SUPER_ADMIN]: ALL_PERMISSIONS,
  [ADMIN_ROLES.OPERATIONS_ADMIN]: [
    ADMIN_PERMISSIONS.ANALYTICS_READ,
    ADMIN_PERMISSIONS.EMERGENCIES_READ,
    ADMIN_PERMISSIONS.EMERGENCIES_WRITE,
    ADMIN_PERMISSIONS.ORDERS_READ,
    ADMIN_PERMISSIONS.ORDERS_WRITE,
    ADMIN_PERMISSIONS.MEDICINES_READ,
    ADMIN_PERMISSIONS.MEDICINES_WRITE,
    ADMIN_PERMISSIONS.USERS_READ,
  ],
  [ADMIN_ROLES.STAFF_ADMIN]: [
    ADMIN_PERMISSIONS.ANALYTICS_READ,
    ADMIN_PERMISSIONS.MEDICINES_READ,
    ADMIN_PERMISSIONS.MEDICINES_WRITE,
    ADMIN_PERMISSIONS.DOCTORS_READ,
    ADMIN_PERMISSIONS.DOCTORS_WRITE,
    ADMIN_PERMISSIONS.DOCTORS_DELETE,
    ADMIN_PERMISSIONS.EMERGENCY_DOCTORS_READ,
    ADMIN_PERMISSIONS.EMERGENCY_DOCTORS_WRITE,
    ADMIN_PERMISSIONS.EMERGENCY_DOCTORS_DELETE,
    ADMIN_PERMISSIONS.NURSES_READ,
    ADMIN_PERMISSIONS.NURSES_WRITE,
    ADMIN_PERMISSIONS.NURSES_DELETE,
    ADMIN_PERMISSIONS.AGENTS_READ,
    ADMIN_PERMISSIONS.AGENTS_WRITE,
    ADMIN_PERMISSIONS.AGENTS_DELETE,
    ADMIN_PERMISSIONS.MEDIA_UPLOAD,
  ],
  [ADMIN_ROLES.SUPPORT_ADMIN]: [
    ADMIN_PERMISSIONS.ANALYTICS_READ,
    ADMIN_PERMISSIONS.EMERGENCIES_READ,
    ADMIN_PERMISSIONS.ORDERS_READ,
    ADMIN_PERMISSIONS.DOCTORS_READ,
    ADMIN_PERMISSIONS.EMERGENCY_DOCTORS_READ,
    ADMIN_PERMISSIONS.NURSES_READ,
    ADMIN_PERMISSIONS.AGENTS_READ,
    ADMIN_PERMISSIONS.MEDICINES_READ,
    ADMIN_PERMISSIONS.USERS_READ,
  ],
};

export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  [ADMIN_ROLES.SUPER_ADMIN]: "Super Admin",
  [ADMIN_ROLES.OPERATIONS_ADMIN]: "Operations Admin",
  [ADMIN_ROLES.STAFF_ADMIN]: "Staff Admin",
  [ADMIN_ROLES.SUPPORT_ADMIN]: "Support Admin",
};

export function resolveAdminRole(adminRole: unknown): AdminRole {
  if (isValidAdminRole(adminRole)) {
    return adminRole;
  }
  // Existing admin accounts without an explicit sub-role default to super_admin
  return ADMIN_ROLES.SUPER_ADMIN;
}

export function getPermissionsForAdminRole(
  adminRole: AdminRole
): AdminPermission[] {
  return ADMIN_ROLE_PERMISSIONS[adminRole];
}

export function hasAdminPermission(
  adminRole: AdminRole,
  permission: AdminPermission
): boolean {
  return ADMIN_ROLE_PERMISSIONS[adminRole].includes(permission);
}
