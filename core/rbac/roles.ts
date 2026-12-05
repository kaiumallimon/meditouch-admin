export const ROLES = {
  ADMIN: "admin",
  USER: "user",
  DOCTOR: "doctor",
} as const;

export type AppRole = (typeof ROLES)[keyof typeof ROLES];

export const ADMIN_ROLES = {
  SUPER_ADMIN: "super_admin",
  OPERATIONS_ADMIN: "operations_admin",
  STAFF_ADMIN: "staff_admin",
  SUPPORT_ADMIN: "support_admin",
} as const;

export type AdminRole = (typeof ADMIN_ROLES)[keyof typeof ADMIN_ROLES];

export const PANELS = {
  WEB_ADMIN: "web_admin",
  FLUTTER_USER: "flutter_user",
  FLUTTER_DOCTOR: "flutter_doctor",
} as const;

export type PanelType = (typeof PANELS)[keyof typeof PANELS];

const PANEL_ALLOWED_ROLES: Record<PanelType, readonly AppRole[]> = {
  [PANELS.WEB_ADMIN]: [ROLES.ADMIN],
  [PANELS.FLUTTER_USER]: [ROLES.USER, ROLES.DOCTOR],
  [PANELS.FLUTTER_DOCTOR]: [ROLES.DOCTOR],
};

export function isValidRole(value: unknown): value is AppRole {
  return (
    value === ROLES.ADMIN ||
    value === ROLES.USER ||
    value === ROLES.DOCTOR
  );
}

export function isValidAdminRole(value: unknown): value is AdminRole {
  return (
    value === ADMIN_ROLES.SUPER_ADMIN ||
    value === ADMIN_ROLES.OPERATIONS_ADMIN ||
    value === ADMIN_ROLES.STAFF_ADMIN ||
    value === ADMIN_ROLES.SUPPORT_ADMIN
  );
}

export function isValidPanel(value: unknown): value is PanelType {
  return (
    value === PANELS.WEB_ADMIN ||
    value === PANELS.FLUTTER_USER ||
    value === PANELS.FLUTTER_DOCTOR
  );
}

/**
 * Enforces panel authentication isolation:
 * - web_admin allows ONLY 'admin'
 * - flutter_user (unified mobile app) allows 'user' and 'doctor'
 * - flutter_doctor allows ONLY 'doctor'
 */
export function isRoleAllowedForPanel(
  role: unknown,
  panel: PanelType
): boolean {
  if (!isValidRole(role)) return false;
  return PANEL_ALLOWED_ROLES[panel].includes(role);
}

export function getExpectedRoleForPanel(panel: PanelType): AppRole {
  return PANEL_ALLOWED_ROLES[panel][0];
}
