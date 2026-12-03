import { ObjectId, type Document, type Sort } from "mongodb";
import { getDb, runWithTransaction } from "@/core/db/mongodb";
import { AppError } from "@/core/http/response";
import type {
  DoctorEntity,
  DoctorQueryParams,
  DoctorSortOption,
  DoctorStats,
} from "./doctors.types";
import type { EditDoctorIdentityInput, UpdateDoctorInput } from "./doctors.schema";

const COLLECTION = "doctors";

function mapDoc(doc: Document): DoctorEntity {
  return {
    id: doc._id.toString(),
    userId: doc.userId ?? "",
    name: doc.name ?? "",
    email: doc.email ?? "",
    phone: doc.phone ?? "",
    district: doc.district ?? "",
    dob: doc.dob ?? "",
    gender: doc.gender ?? "Other",
    degrees: Array.isArray(doc.degrees) ? doc.degrees : [],
    licenseId: doc.licenseId ?? "",
    specialization: doc.specialization ?? "",
    visitingFee: Number(doc.visitingFee ?? 0),
    image: doc.image ?? "",
    status: doc.status === "suspended" ? "suspended" : "active",
    licensingAuthority: doc.licensingAuthority,
    licenseIssueDate: doc.licenseIssueDate,
    licenseExpiryDate: doc.licenseExpiryDate,
    nationalIdNumber: doc.nationalIdNumber,
    hospitalAffiliation: doc.hospitalAffiliation,
    experienceYears:
      typeof doc.experienceYears === "number" ? doc.experienceYears : undefined,
    languages: doc.languages,
    bio: doc.bio,
    licenseDocumentUrl: doc.licenseDocumentUrl,
    nidDocumentUrl: doc.nidDocumentUrl,
    certificateDocumentUrls: Array.isArray(doc.certificateDocumentUrls)
      ? doc.certificateDocumentUrls
      : undefined,
    applicationId: doc.applicationId,
    reviewedByName: doc.reviewedByName,
    reviewedAt: doc.reviewedAt,
    createdAt: doc.createdAt ?? new Date().toISOString(),
    updatedAt: doc.updatedAt ?? new Date().toISOString(),
  };
}

function getSortSpec(sort?: DoctorSortOption): Sort {
  switch (sort) {
    case "name_asc":
      return { name: 1 };
    case "fee_asc":
      return { visitingFee: 1 };
    case "fee_desc":
      return { visitingFee: -1 };
    case "newest":
    default:
      return { createdAt: -1 };
  }
}

export class DoctorsRepository {
  async findAll(search?: string): Promise<DoctorEntity[]> {
    const db = await getDb();
    const query = search
      ? {
          $or: [
            { name: { $regex: search, $options: "i" } },
            { email: { $regex: search, $options: "i" } },
            { specialization: { $regex: search, $options: "i" } },
            { district: { $regex: search, $options: "i" } },
          ],
        }
      : {};

    const docs = await db
      .collection(COLLECTION)
      .find(query)
      .sort({ createdAt: -1 })
      .toArray();
    return docs.map(mapDoc);
  }

  async findPaginated(params: DoctorQueryParams): Promise<{
    items: DoctorEntity[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const db = await getDb();
    const page = Math.max(1, Math.floor(params.page ?? 1));
    const limit = Math.min(100, Math.max(1, Math.floor(params.limit ?? 10)));

    const filter: Record<string, unknown> = {};
    if (params.search) {
      filter.$or = [
        { name: { $regex: params.search, $options: "i" } },
        { email: { $regex: params.search, $options: "i" } },
        { specialization: { $regex: params.search, $options: "i" } },
        { district: { $regex: params.search, $options: "i" } },
        { licenseId: { $regex: params.search, $options: "i" } },
      ];
    }
    if (params.specialization && params.specialization !== "all") {
      filter.specialization = params.specialization;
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
      items: docs.map(mapDoc),
      total,
      page,
      limit,
      totalPages,
    };
  }

  async getStats(): Promise<DoctorStats> {
    const db = await getDb();
    const col = db.collection(COLLECTION);
    const [totalDoctors, specializationsRaw, districtsRaw, feeAgg] =
      await Promise.all([
        col.estimatedDocumentCount(),
        col.distinct("specialization"),
        col.distinct("district"),
        col
          .aggregate<{ avgFee: number }>([
            { $group: { _id: null, avgFee: { $avg: "$visitingFee" } } },
          ])
          .toArray(),
      ]);

    const specializations = (specializationsRaw as string[])
      .filter((s) => typeof s === "string" && s.trim().length > 0)
      .sort((a, b) => a.localeCompare(b));
    const districtsCount = (districtsRaw as string[]).filter(
      (d) => typeof d === "string" && d.trim().length > 0
    ).length;

    return {
      totalDoctors,
      specializationsCount: specializations.length,
      avgFee: Math.round(feeAgg[0]?.avgFee ?? 0),
      districtsCount,
      specializations,
    };
  }

  async findById(id: string): Promise<DoctorEntity | null> {
    if (!ObjectId.isValid(id)) return null;
    const db = await getDb();
    const doc = await db.collection(COLLECTION).findOne({ _id: new ObjectId(id) });
    if (!doc) return null;

    const mapped = mapDoc(doc);
    if (!mapped.licenseDocumentUrl && !mapped.nidDocumentUrl) {
      const appDoc = await db.collection("doctor_applications").findOne({
        $or: [{ approvedDoctorId: id }, { email: mapped.email.toLowerCase() }],
      });
      if (appDoc) {
        return {
          ...mapped,
          licensingAuthority: mapped.licensingAuthority ?? appDoc.licensingAuthority,
          licenseIssueDate: mapped.licenseIssueDate ?? appDoc.licenseIssueDate,
          licenseExpiryDate: mapped.licenseExpiryDate ?? appDoc.licenseExpiryDate,
          nationalIdNumber: mapped.nationalIdNumber ?? appDoc.nationalIdNumber,
          hospitalAffiliation: mapped.hospitalAffiliation ?? appDoc.hospitalAffiliation,
          experienceYears: mapped.experienceYears ?? appDoc.experienceYears,
          languages: mapped.languages ?? appDoc.languages,
          bio: mapped.bio ?? appDoc.bio,
          licenseDocumentUrl: appDoc.licenseDocumentUrl,
          nidDocumentUrl: appDoc.nidDocumentUrl,
          certificateDocumentUrls: Array.isArray(appDoc.certificateDocumentUrls)
            ? appDoc.certificateDocumentUrls
            : undefined,
          applicationId: appDoc._id.toString(),
          reviewedByName: appDoc.reviewedByName,
          reviewedAt: appDoc.reviewedAt,
        };
      }
    }
    return mapped;
  }

  async create(data: Omit<DoctorEntity, "id">): Promise<DoctorEntity> {
    const db = await getDb();
    const result = await db.collection(COLLECTION).insertOne(data);
    return { ...data, id: result.insertedId.toString() };
  }

  async update(id: string, data: UpdateDoctorInput): Promise<DoctorEntity | null> {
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
    data: EditDoctorIdentityInput
  ): Promise<DoctorEntity | null> {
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

    const res = await db.collection(COLLECTION).findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: docUpdate },
      { returnDocument: "after" }
    );
    if (!res) return null;

    if (existing.userId) {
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
  ): Promise<DoctorEntity | null> {
    if (!ObjectId.isValid(id)) return null;
    const db = await getDb();
    const res = await db.collection(COLLECTION).findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: { status, updatedAt: new Date().toISOString() } },
      { returnDocument: "after" }
    );
    if (!res) return null;

    const doctor = mapDoc(res);
    const suspended = status === "suspended";

    if (doctor.userId) {
      const userFilter = ObjectId.isValid(doctor.userId)
        ? { $or: [{ _id: new ObjectId(doctor.userId) }, { id: doctor.userId }] }
        : { id: doctor.userId };

      await db
        .collection("user")
        .updateOne(userFilter, { $set: { suspended, updatedAt: new Date() } });

      if (suspended) {
        const sessionFilter = ObjectId.isValid(doctor.userId)
          ? {
              $or: [
                { userId: doctor.userId },
                { userId: new ObjectId(doctor.userId) },
              ],
            }
          : { userId: doctor.userId };
        await db.collection("session").deleteMany(sessionFilter);
      }
    }

    return doctor;
  }

  async delete(id: string): Promise<boolean> {
    if (!ObjectId.isValid(id)) return false;

    return runWithTransaction(async (db, session) => {
      const opts = session ? { session } : undefined;
      const doctor = await db
        .collection(COLLECTION)
        .findOne({ _id: new ObjectId(id) }, opts);
      if (!doctor) return false;

      const delRes = await db
        .collection(COLLECTION)
        .deleteOne({ _id: new ObjectId(id) }, opts);

      const userId =
        typeof doctor.userId === "string" ? doctor.userId : undefined;
      const email =
        typeof doctor.email === "string"
          ? doctor.email.toLowerCase()
          : undefined;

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
