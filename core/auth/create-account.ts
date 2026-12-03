import crypto from "node:crypto";
import { ObjectId } from "mongodb";
import { auth } from "@/core/auth/auth";
import { getDb } from "@/core/db/mongodb";
import { AppError } from "@/core/http/response";
import { type AdminRole, type AppRole, ROLES } from "@/core/rbac/roles";

export function generateSecurePassword(length = 12): string {
  const charset =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  const bytes = crypto.randomBytes(length);
  let password = "";
  for (let i = 0; i < length; i++) {
    password += charset[bytes[i] % charset.length];
  }
  return password;
}

export interface CreatePanelAccountInput {
  name: string;
  email: string;
  phone?: string;
  image?: string;
  role: AppRole;
  adminRole?: AdminRole;
  password?: string;
}

export async function createPanelAccount(
  input: CreatePanelAccountInput
): Promise<{ userId: string; temporaryPassword: string }> {
  const db = await getDb();
  const existing = await db
    .collection("user")
    .findOne({ email: input.email.toLowerCase() });

  if (existing) {
    throw new AppError(
      409,
      `An account with email '${input.email}' already exists`,
      "EMAIL_ALREADY_EXISTS"
    );
  }

  const temporaryPassword = input.password || generateSecurePassword(12);

  // Create Better Auth user + credential account without affecting caller's session
  const created = await auth.api.signUpEmail({
    body: {
      name: input.name,
      email: input.email.toLowerCase(),
      password: temporaryPassword,
      phone: input.phone,
      image: input.image,
    },
  });

  if (!created?.user?.id) {
    throw new AppError(
      500,
      "Failed to provision authentication account",
      "ACCOUNT_PROVISION_FAILED"
    );
  }

  // Assign the exact RBAC role (and adminRole for admins) in MongoDB
  const filter = ObjectId.isValid(created.user.id)
    ? { $or: [{ _id: new ObjectId(created.user.id) }, { id: created.user.id }] }
    : { id: created.user.id };

  const updateFields: Record<string, unknown> = {
    role: input.role,
    updatedAt: new Date(),
  };
  if (input.role === ROLES.ADMIN && input.adminRole) {
    updateFields.adminRole = input.adminRole;
  }

  await db.collection("user").updateOne(filter, {
    $set: updateFields,
  });

  // Clean up any session created during signUpEmail
  if (created.token) {
    await db.collection("session").deleteMany({ token: created.token });
  }

  return {
    userId: created.user.id,
    temporaryPassword,
  };
}
