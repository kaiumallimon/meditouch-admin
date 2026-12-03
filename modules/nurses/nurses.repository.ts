import { ObjectId, type Document, type Filter, type Sort } from "mongodb";
import { getDb, runWithTransaction } from "@/core/db/mongodb";
import { AppError } from "@/core/http/response";
import type { EditNurseIdentityInput, UpdateNurseInput } from "./nurses.schema";
import type {
  NurseEntity,
  NurseSortOption,
  NursesStats,
  PaginatedNursesResult,
} from "./nurses.types";

const COLLECTION = "nurses";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function mapDoc(doc: Document): NurseEntity {
  return {
    id: doc._id.toString(),
    userId: typeof doc.userId === "string" ? doc.userId : undefined,
    name: doc.name ?? "",
    email: doc.email ?? "",
    phone: doc.phone ?? "",
    district: doc.district ?? "",
    charge: Number(doc.charge ?? 0),
    gender: doc.gender ?? "Other",
    dob: doc.dob ?? "",
    image: doc.image ?? "",
    degrees: Array.isArray(doc.degrees) ? doc.degrees : [],
    status: doc.status === "suspended" ? "suspended" : "active",
    createdAt: doc.createdAt ?? new Date().toISOString(),
    updatedAt: doc.updatedAt ?? new Date().toISOString(),
  };
}

export class NursesRepository {
  async findPaginated(params: {
    page: number;
    limit: number;
    search?: string;
    district?: string;
    sort?: NurseSortOption;
  }): Promise<PaginatedNursesResult> {
    const db = await getDb();
    const col = db.collection(COLLECTION);

    const filter: Filter<Document> = {};
    if (params.search?.trim()) {
      const rx = new RegExp(escapeRegex(params.search.trim()), "i");
      filter.$or = [
        { name: rx },
        { email: rx },
        { phone: rx },
        { district: rx },
      ];
    }

    if (params.district && params.district !== "all") {
      filter.district = params.district;
    }

    let sortSpec: Sort = { createdAt: -1, _id: -1 };
    switch (params.sort) {
      case "name_asc":
        sortSpec = { name: 1, _id: 1 };
        break;
      case "charge_asc":
        sortSpec = { charge: 1, _id: 1 };
        break;
      case "charge_desc":
        sortSpec = { charge: -1, _id: -1 };
        break;
      case "newest":
      default:
        sortSpec = { createdAt: -1, _id: -1 };
        break;
    }

    const skip = (params.page - 1) * params.limit;

    const [docs, total, stats] = await Promise.all([
      col.find(filter).sort(sortSpec).skip(skip).limit(params.limit).toArray(),
      col.countDocuments(filter),
      this.getStats(),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / params.limit));

    return {
      items: docs.map(mapDoc),
      total,
      page: params.page,
      limit: params.limit,
      totalPages,
      stats,
    };
  }

  async getStats(): Promise<NursesStats> {
    const db = await getDb();
    const col = db.collection(COLLECTION);

    const [totalNurses, activeNurses, districtsRaw, chargeAgg] =
      await Promise.all([
        col.countDocuments({}),
        col.countDocuments({ status: { $ne: "suspended" } }),
        col.distinct("district"),
        col
          .aggregate([
            {
              $group: {
                _id: null,
                avgCharge: { $avg: { $ifNull: ["$charge", 0] } },
              },
            },
          ])
          .toArray(),
      ]);

    const districts = (districtsRaw as string[])
      .filter((d) => typeof d === "string" && d.trim().length > 0)
      .sort((a, b) => a.localeCompare(b));

    return {
      totalNurses,
      activeNurses,
      avgCharge: Math.round(chargeAgg[0]?.avgCharge ?? 0),
      districtsCount: districts.length,
      districts,
    };
  }

  async findById(id: string): Promise<NurseEntity | null> {
    if (!ObjectId.isValid(id)) return null;
    const db = await getDb();
    const doc = await db.collection(COLLECTION).findOne({ _id: new ObjectId(id) });
    return doc ? mapDoc(doc) : null;
  }

  async create(data: Omit<NurseEntity, "id">): Promise<NurseEntity> {
    const db = await getDb();
    const result = await db.collection(COLLECTION).insertOne(data);
    return { ...data, id: result.insertedId.toString() };
  }

  async update(id: string, data: UpdateNurseInput): Promise<NurseEntity | null> {
    if (!ObjectId.isValid(id)) return null;
    const db = await getDb();
    const res = await db.collection(COLLECTION).findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: { ...data, updatedAt: new Date().toISOString() } },
      { returnDocument: "after" }
    );
    return res ? mapDoc(res) : null;
  }

  async updateIdentity(
    id: string,
    data: EditNurseIdentityInput
  ): Promise<NurseEntity | null> {
    if (!ObjectId.isValid(id)) return null;
    const db = await getDb();
    const existing = await this.findById(id);
    if (!existing) return null;

    const nextEmail = data.email ? data.email.toLowerCase() : undefined;
    const nextName = data.name;

    if (nextEmail && nextEmail !== existing.email.toLowerCase()) {
      const conflictFilter: Record<string, unknown> = { email: nextEmail };
      if (existing.userId) {
        conflictFilter.id = { $ne: existing.userId };
      }
      const conflict = await db.collection("user").findOne(conflictFilter);
      if (conflict) {
        throw new AppError(
          409,
          "Another account already uses this email address.",
          "EMAIL_TAKEN"
        );
      }
    }

    const docUpdate: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };
    const userUpdate: Record<string, unknown> = {
      updatedAt: new Date(),
    };
    if (nextName !== undefined) {
      docUpdate.name = nextName;
      userUpdate.name = nextName;
    }
    if (nextEmail !== undefined) {
      docUpdate.email = nextEmail;
      userUpdate.email = nextEmail;
    }
    if (data.phone !== undefined) {
      docUpdate.phone = data.phone;
    }
    if (data.district !== undefined) {
      docUpdate.district = data.district;
    }
    if (data.charge !== undefined) {
      docUpdate.charge = data.charge;
    }

    const res = await db.collection(COLLECTION).findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: docUpdate },
      { returnDocument: "after" }
    );
    if (!res) return null;

    if (existing.userId && (nextName !== undefined || nextEmail !== undefined)) {
      const userFilter = ObjectId.isValid(existing.userId)
        ? { $or: [{ _id: new ObjectId(existing.userId) }, { id: existing.userId }] }
        : { id: existing.userId };
      await db.collection("user").updateOne(userFilter, { $set: userUpdate });
    }

    return mapDoc(res);
  }

  async setStatus(
    id: string,
    status: "active" | "suspended"
  ): Promise<NurseEntity | null> {
    if (!ObjectId.isValid(id)) return null;
    const db = await getDb();
    const res = await db.collection(COLLECTION).findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: { status, updatedAt: new Date().toISOString() } },
      { returnDocument: "after" }
    );
    if (!res) return null;

    const nurse = mapDoc(res);
    const suspended = status === "suspended";

    if (nurse.userId) {
      const userFilter = ObjectId.isValid(nurse.userId)
        ? { $or: [{ _id: new ObjectId(nurse.userId) }, { id: nurse.userId }] }
        : { id: nurse.userId };

      await db
        .collection("user")
        .updateOne(userFilter, { $set: { suspended, updatedAt: new Date() } });

      if (suspended) {
        const sessionFilter = ObjectId.isValid(nurse.userId)
          ? {
              $or: [
                { userId: nurse.userId },
                { userId: new ObjectId(nurse.userId) },
              ],
            }
          : { userId: nurse.userId };
        await db.collection("session").deleteMany(sessionFilter);
      }
    }

    return nurse;
  }

  async delete(id: string): Promise<boolean> {
    if (!ObjectId.isValid(id)) return false;

    return runWithTransaction(async (db, session) => {
      const opts = session ? { session } : undefined;
      const nurse = await db
        .collection(COLLECTION)
        .findOne({ _id: new ObjectId(id) }, opts);
      if (!nurse) return false;

      const delRes = await db
        .collection(COLLECTION)
        .deleteOne({ _id: new ObjectId(id) }, opts);

      const userId =
        typeof nurse.userId === "string" ? nurse.userId : undefined;
      const email =
        typeof nurse.email === "string" ? nurse.email.toLowerCase() : undefined;

      if (userId) {
        const userIdOrObj = ObjectId.isValid(userId)
          ? { $or: [{ userId }, { userId: new ObjectId(userId) }] }
          : { userId };
        const userFilter = ObjectId.isValid(userId)
          ? { $or: [{ _id: new ObjectId(userId) }, { id: userId }] }
          : { id: userId };

        await Promise.all([
          db.collection("session").deleteMany(userIdOrObj, opts),
          db.collection("account").deleteMany(userIdOrObj, opts),
          db.collection("user").deleteOne(userFilter, opts),
        ]);
      } else if (email) {
        const userDoc = await db.collection("user").findOne({ email }, opts);
        if (userDoc) {
          const uid = userDoc.id ? String(userDoc.id) : userDoc._id.toString();
          await Promise.all([
            db.collection("session").deleteMany({ userId: uid }, opts),
            db.collection("account").deleteMany({ userId: uid }, opts),
            db.collection("user").deleteOne({ _id: userDoc._id }, opts),
          ]);
        }
      }

      return delRes.deletedCount === 1;
    });
  }
}
