import "dotenv/config";
import { MongoClient } from "mongodb";

/**
 * Usage:
 *   ADMIN_EMAIL=admin@meditouch.com ADMIN_PASSWORD=YourStrongPassword ADMIN_NAME="Super Admin" node scripts/seed-admin.mjs
 */
async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME || "MediTouch Admin";
  const baseUrl = process.env.BETTER_AUTH_URL || "http://localhost:3000";
  const mongoUri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB_NAME || "meditouch";

  if (!email || !password || !mongoUri) {
    console.error("Set MONGODB_URI, ADMIN_EMAIL, and ADMIN_PASSWORD first.");
    process.exit(1);
  }

  const res = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });

  if (!res.ok) {
    const text = await res.text();
    console.error("Sign-up failed:", res.status, text);
    process.exit(1);
  }

  const client = new MongoClient(mongoUri);
  await client.connect();
  const db = client.db(dbName);
  await db.collection("user").updateOne(
    { email: email.toLowerCase() },
    { $set: { role: "admin", updatedAt: new Date() } }
  );
  await client.close();
  console.log(`Admin role granted to ${email}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
