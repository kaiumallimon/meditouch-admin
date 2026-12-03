import { ObjectId, type Document } from "mongodb";
import { getDb } from "@/core/db/mongodb";
import type { DoctorEntity } from "./doctors.types";
import type { UpdateDoctorInput } from "./doctors.schema";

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
    createdAt: doc.createdAt ?? new Date().toISOString(),
    updatedAt: doc.updatedAt ?? new Date().toISOString(),
  };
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

  async findById(id: string): Promise<DoctorEntity | null> {
    if (!ObjectId.isValid(id)) return null;
    const db = await getDb();
    const doc = await db.collection(COLLECTION).findOne({ _id: new ObjectId(id) });
    return doc ? mapDoc(doc) : null;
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

  async delete(id: string): Promise<boolean> {
    if (!ObjectId.isValid(id)) return false;
    const db = await getDb();
    const res = await db.collection(COLLECTION).deleteOne({ _id: new ObjectId(id) });
    return res.deletedCount === 1;
  }
}
