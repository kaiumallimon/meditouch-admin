import { ObjectId, type Document } from "mongodb";
import { getDb } from "@/core/db/mongodb";
import { resolveAdminRole } from "@/core/rbac/permissions";
import { ROLES, type AdminRole, type AppRole } from "@/core/rbac/roles";
import type { PlatformUserEntity } from "./users.types";

const COLLECTION = "user";

function buildIdFilter(id: string): Record<string, unknown> {
  if (ObjectId.isValid(id)) {
    return { $or: [{ _id: new ObjectId(id) }, { id }] };
  }
  return { id };
}

function mapUser(doc: Document): PlatformUserEntity {
  const role = (doc.role as AppRole) || ROLES.USER;
  return {
    id: doc.id ? String(doc.id) : doc._id.toString(),
    name: doc.name ?? "",
    email: doc.email ?? "",
    phone: doc.phone ?? undefined,
    role,
    adminRole:
      role === ROLES.ADMIN ? resolveAdminRole(doc.adminRole) : undefined,
    image: doc.image ?? null,
    createdAt:
      doc.createdAt instanceof Date
        ? doc.createdAt.toISOString()
        : String(doc.createdAt ?? new Date().toISOString()),
  };
}

export class UsersRepository {
  async findAll(role?: AppRole, search?: string): Promise<PlatformUserEntity[]> {
    const db = await getDb();
    const filter: Record<string, unknown> = {};
    if (role) {
      filter.role = role;
    }
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }

    const docs = await db
      .collection(COLLECTION)
      .find(filter)
      .sort({ createdAt: -1 })
      .toArray();
    return docs.map(mapUser);
  }

  async findById(id: string): Promise<PlatformUserEntity | null> {
    const db = await getDb();
    const doc = await db.collection(COLLECTION).findOne(buildIdFilter(id));
    return doc ? mapUser(doc) : null;
  }

  async countSuperAdmins(): Promise<number> {
    const db = await getDb();
    return db.collection(COLLECTION).countDocuments({
      role: ROLES.ADMIN,
      $or: [
        { adminRole: "super_admin" },
        { adminRole: { $exists: false } },
        { adminRole: null },
      ],
    });
  }

  async updateAdminRole(
    id: string,
    adminRole: AdminRole
  ): Promise<PlatformUserEntity | null> {
    const db = await getDb();
    const res = await db
      .collection(COLLECTION)
      .findOneAndUpdate(
        { ...buildIdFilter(id), role: ROLES.ADMIN },
        { $set: { adminRole, updatedAt: new Date() } },
        { returnDocument: "after" }
      );
    return res ? mapUser(res) : null;
  }

  async deleteUserAndSessions(id: string): Promise<boolean> {
    const db = await getDb();
    const user = await this.findById(id);
    if (!user) return false;

    await Promise.all([
      db.collection("session").deleteMany({ userId: user.id }),
      db.collection("account").deleteMany({ userId: user.id }),
    ]);

    const res = await db.collection(COLLECTION).deleteOne(buildIdFilter(id));
    return res.deletedCount === 1;
  }
}
