import { ObjectId, type Document, type Sort } from "mongodb";
import { getDb, runWithTransaction } from "@/core/db/mongodb";
import { AppError } from "@/core/http/response";
import { resolveAdminRole } from "@/core/rbac/permissions";
import { ROLES, type AdminRole, type AppRole } from "@/core/rbac/roles";
import type { EditUserIdentityInput } from "./users.schema";
import type {
  PlatformUserEntity,
  UserQueryParams,
  UserSessionEntity,
  UserSortOption,
  UserStats,
} from "./users.types";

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
    suspended: Boolean(doc.suspended),
    image: doc.image ?? null,
    createdAt:
      doc.createdAt instanceof Date
        ? doc.createdAt.toISOString()
        : String(doc.createdAt ?? new Date().toISOString()),
  };
}

function getSortSpec(sort?: UserSortOption): Sort {
  switch (sort) {
    case "oldest":
      return { createdAt: 1 };
    case "name_asc":
      return { name: 1 };
    case "role_asc":
      return { role: 1, createdAt: -1 };
    case "newest":
    default:
      return { createdAt: -1 };
  }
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

  async findPaginated(params: UserQueryParams): Promise<{
    items: PlatformUserEntity[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const db = await getDb();
    const page = Math.max(1, Math.floor(params.page ?? 1));
    const limit = Math.min(100, Math.max(1, Math.floor(params.limit ?? 10)));

    const filter: Record<string, unknown> = {};
    if (params.role) {
      filter.role = params.role;
    }
    if (params.search) {
      filter.$or = [
        { name: { $regex: params.search, $options: "i" } },
        { email: { $regex: params.search, $options: "i" } },
      ];
    }

    const col = db.collection(COLLECTION);
    const hasFilter = Object.keys(filter).length > 0;
    const [total, docs] = await Promise.all([
      hasFilter ? col.countDocuments(filter) : col.estimatedDocumentCount(),
      col
        .find(filter)
        .sort(getSortSpec(params.sort))
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      items: docs.map(mapUser),
      total,
      page,
      limit,
      totalPages,
    };
  }

  async getStats(): Promise<UserStats> {
    const db = await getDb();
    const col = db.collection(COLLECTION);
    const [totalUsers, patientsCount, doctorsCount, adminsCount] =
      await Promise.all([
        col.estimatedDocumentCount(),
        col.countDocuments({ role: ROLES.USER }),
        col.countDocuments({ role: ROLES.DOCTOR }),
        col.countDocuments({ role: ROLES.ADMIN }),
      ]);

    return {
      totalUsers,
      patientsCount,
      doctorsCount,
      adminsCount,
    };
  }

  async setSuspended(
    id: string,
    suspended: boolean
  ): Promise<PlatformUserEntity | null> {
    const db = await getDb();
    const res = await db
      .collection(COLLECTION)
      .findOneAndUpdate(
        buildIdFilter(id),
        { $set: { suspended, updatedAt: new Date() } },
        { returnDocument: "after" }
      );
    if (!res) return null;

    const mapped = mapUser(res);
    if (mapped.role === ROLES.DOCTOR) {
      await db.collection("doctors").updateMany(
        { userId: mapped.id },
        {
          $set: {
            status: suspended ? "suspended" : "active",
            updatedAt: new Date().toISOString(),
          },
        }
      );
    }

    if (suspended) {
      await db.collection("session").deleteMany({ userId: mapped.id });
    }

    return mapped;
  }

  async updateIdentity(
    id: string,
    data: EditUserIdentityInput
  ): Promise<PlatformUserEntity | null> {
    const db = await getDb();
    const existing = await this.findById(id);
    if (!existing) return null;

    const nextEmail = data.email ? data.email.toLowerCase() : undefined;
    if (nextEmail && nextEmail !== existing.email.toLowerCase()) {
      const conflict = await db.collection(COLLECTION).findOne({
        email: nextEmail,
        id: { $ne: existing.id },
      });
      if (conflict) {
        throw new AppError(
          409,
          "Another account already uses this email address.",
          "EMAIL_TAKEN"
        );
      }
    }

    const userUpdate: Record<string, unknown> = { updatedAt: new Date() };
    const doctorUpdate: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };
    if (data.name !== undefined) {
      userUpdate.name = data.name;
      doctorUpdate.name = data.name;
    }
    if (nextEmail !== undefined) {
      userUpdate.email = nextEmail;
      doctorUpdate.email = nextEmail;
    }
    if (data.phone !== undefined) {
      userUpdate.phone = data.phone;
      doctorUpdate.phone = data.phone;
    }

    const res = await db
      .collection(COLLECTION)
      .findOneAndUpdate(
        buildIdFilter(id),
        { $set: userUpdate },
        { returnDocument: "after" }
      );
    if (!res) return null;

    const mapped = mapUser(res);
    if (mapped.role === ROLES.DOCTOR) {
      await db
        .collection("doctors")
        .updateMany({ userId: mapped.id }, { $set: doctorUpdate });
    }
    return mapped;
  }

  async listSessions(userId: string): Promise<UserSessionEntity[]> {
    const db = await getDb();
    const filter = ObjectId.isValid(userId)
      ? { $or: [{ userId }, { userId: new ObjectId(userId) }] }
      : { userId };

    const docs = await db
      .collection("session")
      .find(filter)
      .sort({ createdAt: -1 })
      .toArray();

    return docs.map((doc) => {
      const rawToken = typeof doc.token === "string" ? doc.token : "";
      const tokenPreview = rawToken
        ? `••••${rawToken.slice(-8)}`
        : "••••••••";
      return {
        id: doc.id ? String(doc.id) : doc._id.toString(),
        tokenPreview,
        ipAddress:
          typeof doc.ipAddress === "string" ? doc.ipAddress : undefined,
        userAgent:
          typeof doc.userAgent === "string" ? doc.userAgent : undefined,
        createdAt:
          doc.createdAt instanceof Date
            ? doc.createdAt.toISOString()
            : String(doc.createdAt ?? new Date().toISOString()),
        expiresAt:
          doc.expiresAt instanceof Date
            ? doc.expiresAt.toISOString()
            : String(doc.expiresAt ?? new Date().toISOString()),
      };
    });
  }

  async revokeSession(userId: string, sessionId?: string): Promise<number> {
    const db = await getDb();
    const userFilter = ObjectId.isValid(userId)
      ? { $or: [{ userId }, { userId: new ObjectId(userId) }] }
      : { userId };

    if (!sessionId) {
      const res = await db.collection("session").deleteMany(userFilter);
      return res.deletedCount;
    }

    const sessionIdFilter = ObjectId.isValid(sessionId)
      ? { $or: [{ _id: new ObjectId(sessionId) }, { id: sessionId }] }
      : { id: sessionId };

    const res = await db
      .collection("session")
      .deleteOne({ $and: [userFilter, sessionIdFilter] });
    return res.deletedCount;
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
    return runWithTransaction(async (db, session) => {
      const opts = session ? { session } : undefined;
      const doc = await db
        .collection(COLLECTION)
        .findOne(buildIdFilter(id), opts);
      if (!doc) return false;

      const user = mapUser(doc);
      const userIdFilter = ObjectId.isValid(user.id)
        ? { $or: [{ userId: user.id }, { userId: new ObjectId(user.id) }] }
        : { userId: user.id };

      await Promise.all([
        db.collection("session").deleteMany(userIdFilter, opts),
        db.collection("account").deleteMany(userIdFilter, opts),
        db
          .collection("doctors")
          .deleteMany(
            {
              $or: [
                { userId: user.id },
                ...(user.email ? [{ email: user.email.toLowerCase() }] : []),
              ],
            },
            opts
          ),
      ]);

      const res = await db
        .collection(COLLECTION)
        .deleteOne(buildIdFilter(id), opts);
      return res.deletedCount === 1;
    });
  }
}
