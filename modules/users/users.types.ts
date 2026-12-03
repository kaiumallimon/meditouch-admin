import type { AdminRole, AppRole } from "@/core/rbac/roles";

export interface PlatformUserEntity {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: AppRole;
  adminRole?: AdminRole;
  suspended: boolean;
  image?: string | null;
  createdAt: string;
}

export type UserSortOption = "newest" | "oldest" | "name_asc" | "role_asc";

export interface UserQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  role?: AppRole;
  sort?: UserSortOption;
}

export interface UserStats {
  totalUsers: number;
  patientsCount: number;
  doctorsCount: number;
  adminsCount: number;
}

export interface PaginatedUsersResult {
  items: PlatformUserEntity[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  stats: UserStats;
}

export interface UserSessionEntity {
  id: string;
  tokenPreview: string;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
  expiresAt: string;
}
