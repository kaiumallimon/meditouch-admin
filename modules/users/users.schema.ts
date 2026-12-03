import { z } from "zod";
import { ADMIN_ROLES } from "@/core/rbac/roles";

export const adminRoleEnum = z.enum([
  ADMIN_ROLES.SUPER_ADMIN,
  ADMIN_ROLES.OPERATIONS_ADMIN,
  ADMIN_ROLES.STAFF_ADMIN,
  ADMIN_ROLES.SUPPORT_ADMIN,
]);

export const createAdminSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
  phone: z.string().min(6).max(20).optional(),
  adminRole: adminRoleEnum.default(ADMIN_ROLES.OPERATIONS_ADMIN),
});

export const updateAdminRoleSchema = z.object({
  adminRole: adminRoleEnum,
});

export type CreateAdminInput = z.infer<typeof createAdminSchema>;
export type UpdateAdminRoleInput = z.infer<typeof updateAdminRoleSchema>;
