import { ObjectId, type Document, type Filter, type Sort } from "mongodb";
import { getDb } from "@/core/db/mongodb";
import type {
  DoctorApplicationEntity,
  DoctorApplicationSortOption,
  DoctorApplicationStatus,
  DoctorApplicationsStats,
  DoctorVerificationChecks,
  PaginatedDoctorApplicationsResult,
} from "./doctor-applications.types";

const COLLECTION = "doctor_applications";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function mapDoc(doc: Document): DoctorApplicationEntity {
  return {
    id: doc._id.toString(),
    name: doc.name ?? "",
    email: doc.email ?? "",
    phone: doc.phone ?? "",
    district: doc.district ?? "",
    dob: doc.dob ?? "",
    gender: doc.gender ?? "Other",
    degrees: Array.isArray(doc.degrees) ? doc.degrees : [],
    licenseId: doc.licenseId ?? "",
    licensingAuthority: doc.licensingAuthority ?? "BMDC",
    licenseIssueDate: doc.licenseIssueDate ?? "",
    licenseExpiryDate: doc.licenseExpiryDate ?? "",
    nationalIdNumber: doc.nationalIdNumber ?? "",
    specialization: doc.specialization ?? "",
    visitingFee: Number(doc.visitingFee ?? 0),
    hospitalAffiliation: doc.hospitalAffiliation ?? "",
    experienceYears: Number(doc.experienceYears ?? 0),
    languages: doc.languages ?? "",
    bio: doc.bio ?? "",
    image: doc.image ?? "",
    licenseDocumentUrl: doc.licenseDocumentUrl ?? "",
    nidDocumentUrl: doc.nidDocumentUrl ?? "",
    certificateDocumentUrls: Array.isArray(doc.certificateDocumentUrls)
      ? doc.certificateDocumentUrls
      : [],
    acceptedTerms: Boolean(doc.acceptedTerms),
    status: (doc.status as DoctorApplicationStatus) ?? "pending",
    verificationChecks: doc.verificationChecks ?? {
      emailAvailable: true,
      licenseAvailable: true,
      nidAvailable: true,
      licenseNotExpired: true,
    },
    reviewedBy: doc.reviewedBy,
    reviewedByName: doc.reviewedByName,
    reviewedAt: doc.reviewedAt,
    rejectionReason: doc.rejectionReason,
    approvedDoctorId: doc.approvedDoctorId,
    createdAt: doc.createdAt ?? new Date().toISOString(),
    updatedAt: doc.updatedAt ?? new Date().toISOString(),
  };
}

export class DoctorApplicationsRepository {
  async runPreChecks(params: {
    email: string;
    licenseId: string;
    nationalIdNumber: string;
    licenseExpiryDate: string;
    excludeApplicationId?: string;
  }): Promise<DoctorVerificationChecks> {
    const db = await getDb();
    const emailLower = params.email.trim().toLowerCase();
    const licenseTrim = params.licenseId.trim();
    const nidDigits = params.nationalIdNumber.replace(/[\s-]/g, "");

    const pendingFilter: Filter<Document> = { status: "pending" };
    if (params.excludeApplicationId && ObjectId.isValid(params.excludeApplicationId)) {
      pendingFilter._id = { $ne: new ObjectId(params.excludeApplicationId) };
    }

    const [existingUser, existingDoctor, pendingEmail, existingDocLicense, pendingLicense, pendingNid] =
      await Promise.all([
        db.collection("user").findOne({ email: emailLower }, { projection: { _id: 1 } }),
        db.collection("doctors").findOne({ email: emailLower }, { projection: { _id: 1 } }),
        db.collection(COLLECTION).findOne({ ...pendingFilter, email: emailLower }, { projection: { _id: 1 } }),
        db.collection("doctors").findOne(
          { licenseId: new RegExp(`^${escapeRegex(licenseTrim)}$`, "i") },
          { projection: { _id: 1 } }
        ),
        db.collection(COLLECTION).findOne(
          {
            ...pendingFilter,
            licenseId: new RegExp(`^${escapeRegex(licenseTrim)}$`, "i"),
          },
          { projection: { _id: 1 } }
        ),
        db.collection(COLLECTION).findOne(
          { ...pendingFilter, nationalIdNumber: nidDigits },
          { projection: { _id: 1 } }
        ),
      ]);

    const expiry = new Date(params.licenseExpiryDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const licenseNotExpired = !Number.isNaN(expiry.getTime()) ? expiry >= today : false;

    return {
      emailAvailable: !existingUser && !existingDoctor && !pendingEmail,
      licenseAvailable: !existingDocLicense && !pendingLicense,
      nidAvailable: !pendingNid,
      licenseNotExpired,
    };
  }

  async create(
    data: Omit<DoctorApplicationEntity, "id">
  ): Promise<DoctorApplicationEntity> {
    const db = await getDb();
    const res = await db.collection(COLLECTION).insertOne(data);
    return { ...data, id: res.insertedId.toString() };
  }

  async findById(id: string): Promise<DoctorApplicationEntity | null> {
    if (!ObjectId.isValid(id)) return null;
    const db = await getDb();
    const doc = await db.collection(COLLECTION).findOne({ _id: new ObjectId(id) });
    return doc ? mapDoc(doc) : null;
  }

  async getStats(): Promise<DoctorApplicationsStats> {
    const db = await getDb();
    const col = db.collection(COLLECTION);
    const [total, pending, approved, declined] = await Promise.all([
      col.countDocuments({}),
      col.countDocuments({ status: "pending" }),
      col.countDocuments({ status: "approved" }),
      col.countDocuments({ status: "declined" }),
    ]);
    return { total, pending, approved, declined };
  }

  async findPaginated(params: {
    page: number;
    limit: number;
    status?: DoctorApplicationStatus | "all";
    search?: string;
    sort?: DoctorApplicationSortOption;
  }): Promise<PaginatedDoctorApplicationsResult> {
    const db = await getDb();
    const col = db.collection(COLLECTION);

    const filter: Filter<Document> = {};
    if (params.status && params.status !== "all") {
      filter.status = params.status;
    }

    if (params.search?.trim()) {
      const rx = new RegExp(escapeRegex(params.search.trim()), "i");
      filter.$or = [
        { name: rx },
        { email: rx },
        { licenseId: rx },
        { specialization: rx },
        { hospitalAffiliation: rx },
        { district: rx },
      ];
    }

    let sortSpec: Sort = { createdAt: -1, _id: -1 };
    if (params.sort === "oldest") {
      sortSpec = { createdAt: 1, _id: 1 };
    } else if (params.sort === "name_asc") {
      sortSpec = { name: 1, _id: 1 };
    }

    const skip = (params.page - 1) * params.limit;
    const [docs, total, stats] = await Promise.all([
      col.find(filter).sort(sortSpec).skip(skip).limit(params.limit).toArray(),
      col.countDocuments(filter),
      this.getStats(),
    ]);

    return {
      items: docs.map(mapDoc),
      total,
      page: params.page,
      limit: params.limit,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
      stats,
    };
  }

  async markApproved(
    id: string,
    params: {
      approvedDoctorId: string;
      reviewedBy: string;
      reviewedByName: string;
    }
  ): Promise<DoctorApplicationEntity | null> {
    if (!ObjectId.isValid(id)) return null;
    const db = await getDb();
    const now = new Date().toISOString();
    const res = await db.collection(COLLECTION).findOneAndUpdate(
      { _id: new ObjectId(id), status: "pending" },
      {
        $set: {
          status: "approved",
          approvedDoctorId: params.approvedDoctorId,
          reviewedBy: params.reviewedBy,
          reviewedByName: params.reviewedByName,
          reviewedAt: now,
          updatedAt: now,
        },
      },
      { returnDocument: "after" }
    );
    return res ? mapDoc(res) : null;
  }

  async markDeclined(
    id: string,
    params: {
      reason: string;
      reviewedBy: string;
      reviewedByName: string;
    }
  ): Promise<DoctorApplicationEntity | null> {
    if (!ObjectId.isValid(id)) return null;
    const db = await getDb();
    const now = new Date().toISOString();
    const res = await db.collection(COLLECTION).findOneAndUpdate(
      { _id: new ObjectId(id), status: "pending" },
      {
        $set: {
          status: "declined",
          rejectionReason: params.reason,
          reviewedBy: params.reviewedBy,
          reviewedByName: params.reviewedByName,
          reviewedAt: now,
          updatedAt: now,
        },
      },
      { returnDocument: "after" }
    );
    return res ? mapDoc(res) : null;
  }
}
