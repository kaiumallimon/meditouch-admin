import type { Db, IndexSpecification } from "mongodb";

async function safeCreateIndex(
  db: Db,
  collection: string,
  spec: IndexSpecification,
  options?: { expireAfterSeconds?: number; unique?: boolean }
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

    // User-scoped Cart & Idempotency
    safeCreateIndex(db, "carts", { userId: 1 }, { unique: true }),
    safeCreateIndex(
      db,
      "cart_idempotency",
      { userId: 1, key: 1 },
      { unique: true }
    ),
    safeCreateIndex(
      db,
      "cart_idempotency",
      { createdAt: 1 },
      { expireAfterSeconds: 24 * 60 * 60 }
    ),

    // User Addresses, Orders & bKash Sessions
    safeCreateIndex(db, "user_addresses", { userId: 1, isDefault: -1, createdAt: -1 }),
    safeCreateIndex(db, "orders", { userId: 1, orderDate: -1 }),
    safeCreateIndex(db, "bkash_sessions", { paymentID: 1 }, { unique: true }),
    safeCreateIndex(
      db,
      "bkash_sessions",
      { createdAt: 1 },
      { expireAfterSeconds: 24 * 60 * 60 }
    ),
    safeCreateIndex(
      db,
      "order_idempotency",
      { userId: 1, key: 1 },
      { unique: true }
    ),
    safeCreateIndex(
      db,
      "order_idempotency",
      { createdAt: 1 },
      { expireAfterSeconds: 24 * 60 * 60 }
    ),

    // Doctor Schedules & Queue Appointments
    safeCreateIndex(db, "doctor_schedules", { userId: 1 }, { unique: true }),
    safeCreateIndex(db, "appointments", {
      doctorId: 1,
      date: 1,
      serialNumber: 1,
    }),
    safeCreateIndex(db, "appointments", {
      patientUserId: 1,
      date: -1,
      serialNumber: 1,
    }),
    safeCreateIndex(db, "appointments", { bkashPaymentId: 1 }),

    // Real-Time Messaging
    safeCreateIndex(
      db,
      "conversations",
      { patientUserId: 1, doctorUserId: 1 },
      { unique: true }
    ),
    safeCreateIndex(db, "conversations", { doctorUserId: 1, lastMessageAt: -1 }),
    safeCreateIndex(db, "conversations", { patientUserId: 1, lastMessageAt: -1 }),
    safeCreateIndex(db, "messages", { conversationId: 1, createdAt: 1 }),
    safeCreateIndex(db, "appointments", {
      doctorUserId: 1,
      date: 1,
      serialNumber: 1,
    }),
  ]);
}
