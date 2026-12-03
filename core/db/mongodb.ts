import { MongoClient, type Db } from "mongodb";

declare global {
  var __mongoClientPromise: Promise<MongoClient> | undefined;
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
  return client.db(dbName);
}

/**
 * Synchronous client accessor for Better Auth's MongoDB adapter.
 * Connects lazily on first query.
 */
export function createLazyMongoDb(): Db {
  const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/meditouch";
  const dbName = process.env.MONGODB_DB_NAME || "meditouch";
  const client = new MongoClient(uri, {
    maxPoolSize: 20,
    minPoolSize: 2,
  });
  return client.db(dbName);
}
