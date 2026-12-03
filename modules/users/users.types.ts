import type { AdminRole, AppRole } from "@/core/rbac/roles";

export interface PlatformUserEntity {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: AppRole;
  adminRole?: AdminRole;
  image?: string | null;
  createdAt: string;
}
