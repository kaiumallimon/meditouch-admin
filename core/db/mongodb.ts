import { MongoClient, type ClientSession, type Db } from "mongodb";
import { ensureMongoIndexes } from "./indexes";

declare global {
  var __mongoClientPromise: Promise<MongoClient> | undefined;
  var __mongoSyncClient: MongoClient | undefined;
  var __mongoIndexesPromise: Promise<void> | undefined;
}

function getMongoUri(): string {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not configured in environment variables.");
  }
  return uri;
}

export async function getMongoClient(): Promise<MongoClient> {
  if (!globalThis.__mongoClientPromise) {
    const client = new MongoClient(getMongoUri(), {
      maxPoolSize: 20,
      minPoolSize: 2,
    });
    globalThis.__mongoClientPromise = client.connect();
  }
  return globalThis.__mongoClientPromise;
}

export async function getDb(): Promise<Db> {
  const client = await getMongoClient();
  const dbName = process.env.MONGODB_DB_NAME || "meditouch";
  const db = client.db(dbName);
  if (!globalThis.__mongoIndexesPromise) {
    globalThis.__mongoIndexesPromise = ensureMongoIndexes(db).catch((err) => {
      globalThis.__mongoIndexesPromise = undefined;
      console.error("Failed to ensure MongoDB indexes:", err);
    });
  }
  await globalThis.__mongoIndexesPromise;
  return db;
}

/**
 * Executes `fn` inside a MongoDB ACID transaction when supported (replica set /
 * Atlas), falling back to non-transactional execution on standalone servers.
 */
export async function runWithTransaction<T>(
  fn: (db: Db, session?: ClientSession) => Promise<T>
): Promise<T> {
  const client = await getMongoClient();
  const db = await getDb();
  const session = client.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await fn(db, session);
    });
    return result;
  } catch (err: unknown) {
    const code = (err as { code?: number })?.code;
    const msg = err instanceof Error ? err.message : "";
    if (
      code === 20 ||
      msg.includes("Transaction numbers are only allowed on a replica set")
    ) {
      return fn(db, undefined);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

/**
 * Singleton synchronous client accessor for Better Auth's MongoDB adapter.
 * Cached on globalThis to prevent connection pool leaks across Next.js HMR reloads.
 */
export function createLazyMongoDb(): Db {
  const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/meditouch";
  const dbName = process.env.MONGODB_DB_NAME || "meditouch";
  if (!globalThis.__mongoSyncClient) {
    globalThis.__mongoSyncClient = new MongoClient(uri, {
      maxPoolSize: 20,
      minPoolSize: 2,
    });
  }
  return globalThis.__mongoSyncClient.db(dbName);
}
