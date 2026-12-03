import { createPanelAccount } from "@/core/auth/create-account";
import { AppError } from "@/core/http/response";
import { ADMIN_ROLES, ROLES, type AppRole } from "@/core/rbac/roles";
import { UsersRepository } from "./users.repository";
import {
  createAdminSchema,
  editUserIdentitySchema,
  updateAdminRoleSchema,
  type CreateAdminInput,
  type EditUserIdentityInput,
  type UpdateAdminRoleInput,
} from "./users.schema";
import type {
  PaginatedUsersResult,
  PlatformUserEntity,
  UserQueryParams,
  UserSessionEntity,
} from "./users.types";

export class UsersService {
  constructor(private readonly repo = new UsersRepository()) {}

  async listUsers(
    role?: AppRole,
    search?: string
  ): Promise<PlatformUserEntity[]> {
    return this.repo.findAll(role, search?.trim());
  }

  async listPaginated(params: UserQueryParams): Promise<PaginatedUsersResult> {
    const [paginated, stats] = await Promise.all([
      this.repo.findPaginated({
        ...params,
        search: params.search?.trim() || undefined,
      }),
      this.repo.getStats(),
    ]);
    return {
      ...paginated,
      stats,
    };
  }

  async setUserSuspended(
    targetId: string,
    actorUserId: string,
    suspended: boolean
  ): Promise<PlatformUserEntity> {
    const target = await this.repo.findById(targetId);
    if (!target) {
      throw new AppError(404, "Account not found", "NOT_FOUND");
    }

    if (target.id === actorUserId && suspended) {
      throw new AppError(
        400,
        "You cannot suspend your own active account.",
        "CANNOT_SELF_SUSPEND"
      );
    }

    const updated = await this.repo.setSuspended(targetId, suspended);
    if (!updated) {
      throw new AppError(404, "Account not found", "NOT_FOUND");
    }
    return updated;
  }

  async updateUserIdentity(
    targetId: string,
    input: EditUserIdentityInput
  ): Promise<PlatformUserEntity> {
    const parsed = editUserIdentitySchema.parse(input);
    const updated = await this.repo.updateIdentity(targetId, parsed);
    if (!updated) {
      throw new AppError(404, "Account not found", "NOT_FOUND");
    }
    return updated;
  }

  async listUserSessions(targetId: string): Promise<UserSessionEntity[]> {
    const target = await this.repo.findById(targetId);
    if (!target) {
      throw new AppError(404, "Account not found", "NOT_FOUND");
    }
    return this.repo.listSessions(target.id);
  }

  async revokeUserSessions(
    targetId: string,
    sessionId?: string
  ): Promise<number> {
    const target = await this.repo.findById(targetId);
    if (!target) {
      throw new AppError(404, "Account not found", "NOT_FOUND");
    }
    return this.repo.revokeSession(target.id, sessionId);
  }

  async listAdmins(search?: string): Promise<PlatformUserEntity[]> {
    return this.repo.findAll(ROLES.ADMIN, search?.trim());
  }

  async createAdmin(input: CreateAdminInput): Promise<PlatformUserEntity> {
    const parsed = createAdminSchema.parse(input);

    const { userId } = await createPanelAccount({
      name: parsed.name,
      email: parsed.email,
      phone: parsed.phone,
      role: ROLES.ADMIN,
      adminRole: parsed.adminRole,
      password: parsed.password,
    });

    const created = await this.repo.findById(userId);
    if (!created) {
      throw new AppError(500, "Created admin could not be loaded", "NOT_FOUND");
    }
    return created;
  }

  async updateAdminRole(
    targetId: string,
    actorUserId: string,
    input: UpdateAdminRoleInput
  ): Promise<PlatformUserEntity> {
    const parsed = updateAdminRoleSchema.parse(input);
    const target = await this.repo.findById(targetId);

    if (!target || target.role !== ROLES.ADMIN) {
      throw new AppError(404, "Admin account not found", "NOT_FOUND");
    }

    if (target.id === actorUserId && parsed.adminRole !== ADMIN_ROLES.SUPER_ADMIN) {
      throw new AppError(
        400,
        "You cannot demote your own Super Admin account.",
        "CANNOT_SELF_DEMOTE"
      );
    }

    if (
      target.adminRole === ADMIN_ROLES.SUPER_ADMIN &&
      parsed.adminRole !== ADMIN_ROLES.SUPER_ADMIN
    ) {
      const superAdminCount = await this.repo.countSuperAdmins();
      if (superAdminCount <= 1) {
        throw new AppError(
          400,
          "Cannot demote the last remaining Super Admin.",
          "LAST_SUPER_ADMIN"
        );
      }
    }

    const updated = await this.repo.updateAdminRole(targetId, parsed.adminRole);
    if (!updated) {
      throw new AppError(404, "Admin account not found", "NOT_FOUND");
    }
    return updated;
  }

  async deleteAccount(targetId: string, actorUserId: string): Promise<void> {
    const target = await this.repo.findById(targetId);
    if (!target) {
      throw new AppError(404, "Account not found", "NOT_FOUND");
    }

    if (target.id === actorUserId) {
      throw new AppError(
        400,
        "You cannot delete your own active account.",
        "CANNOT_SELF_DELETE"
      );
    }

    if (
      target.role === ROLES.ADMIN &&
      target.adminRole === ADMIN_ROLES.SUPER_ADMIN
    ) {
      const superAdminCount = await this.repo.countSuperAdmins();
      if (superAdminCount <= 1) {
        throw new AppError(
          400,
          "Cannot delete the last remaining Super Admin.",
          "LAST_SUPER_ADMIN"
        );
      }
    }

    await this.repo.deleteUserAndSessions(targetId);
  }
}
