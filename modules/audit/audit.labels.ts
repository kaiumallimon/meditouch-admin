const ACTION_LABELS: Record<string, string> = {
  "auth.login": "User Sign-In",
  "auth.logout": "User Sign-Out",
  "auth.register": "Patient Registration",
  "auth.me": "Session Verification",
  "auth.forgot_password": "Password Reset Requested",
  "auth.reset_password": "Password Reset Completed",
  "analytics.read": "Viewed Dashboard Analytics",
  "media.upload": "Uploaded Media Asset",
  "admins.list": "Viewed Admin Accounts",
  "admins.create": "Created Admin Account",
  "admins.role_update": "Updated Admin Role",
  "admins.delete": "Deleted Admin Account",
  "doctors.list": "Viewed Doctors Directory",
  "doctors.read": "Viewed Doctor Profile",
  "doctors.create": "Registered New Doctor",
  "doctors.update": "Updated Doctor Record",
  "doctors.delete": "Deleted Doctor Record",
  "doctors.password_reset": "Sent Doctor Password Reset",
  "doctor_applications.submit": "Submitted Doctor Application",
  "doctor_applications.list": "Viewed Doctor Verification Requests",
  "doctor_applications.read": "Inspected Doctor Application",
  "doctor_applications.approve": "Approved Doctor Application",
  "doctor_applications.decline": "Declined Doctor Application",
  "emergency_doctors.list": "Viewed Emergency Doctors",
  "emergency_doctors.create": "Added Emergency Doctor",
  "emergency_doctors.update": "Updated Emergency Doctor",
  "emergency_doctors.delete": "Deleted Emergency Doctor",
  "nurses.list": "Viewed Nurses Directory",
  "nurses.read": "Viewed Nurse Profile",
  "nurses.create": "Added Nurse",
  "nurses.update": "Updated Nurse",
  "nurses.delete": "Deleted Nurse",
  "nurses.password_reset": "Sent Nurse Password Reset",
  "agents.list": "Viewed Agents Directory",
  "agents.create": "Added Agent",
  "agents.update": "Updated Agent",
  "agents.delete": "Deleted Agent",
  "emergencies.list": "Viewed Emergency Requests",
  "emergencies.update_status": "Updated Emergency Status",
  "orders.list": "Viewed Pharmacy Orders",
  "orders.update_status": "Updated Order Status",
  "medicines.list": "Browsed Medicine Catalog",
  "medicines.read": "Viewed Medicine Details",
  "medicines.update": "Updated Medicine Inventory & Pricing",
  "users.list": "Viewed Platform Users",
  "users.update_status": "Updated User Account Status",
  "users.delete": "Deleted User Account",
  "users.password_reset": "Sent User Password Reset",
  "users.sessions.list": "Viewed User Sessions",
  "users.sessions.revoke": "Revoked User Sessions",
  "doctor.profile.read": "Viewed Doctor App Profile",
  "user.profile.read": "Viewed Patient App Profile",
  "audit.list": "Viewed Audit Logs",
  "audit.read": "Inspected Audit Event",
};

/**
 * Returns a human-readable label for a technical audit action identifier,
 * falling back to Title Case formatting for future/dynamic action names.
 */
export function formatAuditActionLabel(action: string): string {
  if (!action) return "Unknown Event";
  const mapped = ACTION_LABELS[action];
  if (mapped) return mapped;

  return action
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");
}
