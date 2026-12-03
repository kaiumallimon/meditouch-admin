import crypto from "node:crypto";
import { ObjectId } from "mongodb";
import { auth } from "@/core/auth/auth";
import { getDb } from "@/core/db/mongodb";
import { AppError } from "@/core/http/response";
import { type AdminRole, type AppRole, ROLES } from "@/core/rbac/roles";

const CONSONANTS_UPPER = "BCDFGHJKLMNPQRSTVWXYZ";
const CONSONANTS_LOWER = "bcdfghjkmnpqrstvwxyz";
const VOWELS_LOWER = "aeiou";
const DIGITS = "23456789";
const SYMBOLS = "!@#$%";

/**
 * Generates a cryptographically random, human-readable strong password
 * (8–12 characters, default 10) with unambiguous characters and guaranteed
 * uppercase, lowercase, digit, and symbol classes (e.g. `Kora-482!M`).
 */
export function generateSecurePassword(length = 10): string {
  const clamped = Math.min(12, Math.max(8, length));
  const pick = (pool: string) => pool[crypto.randomInt(0, pool.length)];

  // 4-char pronounceable prefix (CVCV)
  const prefix =
    pick(CONSONANTS_UPPER) +
    pick(VOWELS_LOWER) +
    pick(CONSONANTS_LOWER) +
    pick(VOWELS_LOWER);

  const symbol = pick(SYMBOLS);
  const trailingUpper = pick(CONSONANTS_UPPER);
  const digitsCount = clamped - 7; // 4 (prefix) + 1 ('-') + 1 (symbol) + 1 (trailingUpper)
  let digits = "";
  for (let i = 0; i < digitsCount; i++) {
    digits += pick(DIGITS);
  }

  return `${prefix}-${digits}${symbol}${trailingUpper}`;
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

  const temporaryPassword = input.password || generateSecurePassword(10);

  // Pass `asResponse: true` so Better Auth's `nextCookies()` plugin does NOT
  // overwrite the calling admin's session cookie via `next/headers`.
  const signUpRes = await auth.api.signUpEmail({
    body: {
      name: input.name,
      email: input.email.toLowerCase(),
      password: temporaryPassword,
      phone: input.phone,
      image: input.image,
    },
    asResponse: true,
  });

  if (!signUpRes.ok) {
    const errBody = (await signUpRes.json().catch(() => ({}))) as {
      message?: string;
    };
    throw new AppError(
      signUpRes.status || 500,
      errBody.message || "Failed to provision authentication account",
      "ACCOUNT_PROVISION_FAILED"
    );
  }

  const created = (await signUpRes.json()) as {
    token?: string;
    user?: { id?: string };
  };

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
