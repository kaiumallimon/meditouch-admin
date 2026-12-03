import type { Db, IndexSpecification } from "mongodb";

async function safeCreateIndex(
  db: Db,
  collection: string,
  spec: IndexSpecification,
  options?: { expireAfterSeconds?: number }
): Promise<void> {
  try {
    await db.collection(collection).createIndex(spec, options);
  } catch (err: unknown) {
    // Code 85 (IndexOptionsConflict) / 86 (IndexKeySpecsConflict):
    // an equivalent index already exists under another name (e.g. Better Auth's).
    const code = (err as { code?: number })?.code;
    if (code !== 85 && code !== 86) {
      throw err;
    }
  }
}

/**
 * Ensures performance indexes exist across MediTouch MongoDB collections.
 * Safe to call repeatedly; skips indexes that already exist.
 */
export async function ensureMongoIndexes(db: Db): Promise<void> {
  await Promise.all([
    // Doctors collection
    safeCreateIndex(db, "doctors", { createdAt: -1 }),
    safeCreateIndex(db, "doctors", { name: 1 }),
    safeCreateIndex(db, "doctors", { visitingFee: 1 }),
    safeCreateIndex(db, "doctors", { specialization: 1, createdAt: -1 }),
    safeCreateIndex(db, "doctors", { specialization: 1, name: 1 }),
    safeCreateIndex(db, "doctors", { specialization: 1, visitingFee: 1 }),
    safeCreateIndex(db, "doctors", { district: 1 }),
    safeCreateIndex(db, "doctors", { status: 1 }),
    safeCreateIndex(db, "doctors", { userId: 1 }),
    safeCreateIndex(db, "doctors", { licenseId: 1 }),
    safeCreateIndex(db, "doctors", {
      name: "text",
      email: "text",
      specialization: "text",
      district: "text",
      licenseId: "text",
    }),

    // User & Session collections
    safeCreateIndex(db, "user", { id: 1 }),
    safeCreateIndex(db, "user", { email: 1 }),
    safeCreateIndex(db, "user", { role: 1 }),
    safeCreateIndex(db, "user", { createdAt: -1 }),
    safeCreateIndex(db, "user", { name: 1 }),
    safeCreateIndex(db, "user", { role: 1, createdAt: -1 }),
    safeCreateIndex(db, "user", { role: 1, name: 1 }),
    safeCreateIndex(db, "user", { suspended: 1 }),
    safeCreateIndex(db, "user", { name: "text", email: "text" }),
    safeCreateIndex(db, "session", { userId: 1 }),
    safeCreateIndex(db, "session", { token: 1 }),

    // Orders & Emergencies
    safeCreateIndex(db, "orders", { status: 1, createdAt: -1 }),
    safeCreateIndex(db, "emergencies", { status: 1, createdAt: -1 }),

    // Audit Logs (with 90-day TTL retention)
    safeCreateIndex(db, "audit_logs", { timestamp: -1 }),
    safeCreateIndex(db, "audit_logs", { category: 1, timestamp: -1 }),
    safeCreateIndex(db, "audit_logs", { outcome: 1, timestamp: -1 }),
    safeCreateIndex(db, "audit_logs", { "actor.userId": 1, timestamp: -1 }),
    safeCreateIndex(db, "audit_logs", { action: 1, timestamp: -1 }),
    safeCreateIndex(
      db,
      "audit_logs",
      { createdAtDate: 1 },
      { expireAfterSeconds: 90 * 24 * 60 * 60 }
    ),
  ]);
}
