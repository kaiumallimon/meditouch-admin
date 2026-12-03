import { ObjectId, type Document } from "mongodb";
import { getDb } from "@/core/db/mongodb";
import type { EmergencyDoctorEntity } from "./emergency-doctors.types";
import type { UpdateEmergencyDoctorInput } from "./emergency-doctors.schema";

const COLLECTION = "emergency_doctors";

function mapDoc(doc: Document): EmergencyDoctorEntity {
  return {
    id: doc._id.toString(),
    name: doc.name ?? "",
    email: doc.email ?? "",
    phone: doc.phone ?? "",
    specialization: doc.specialization ?? "",
    hospital: doc.hospital ?? "",
    district: doc.district ?? "",
    gender: doc.gender ?? "Other",
    dob: doc.dob ?? "",
    image: doc.image ?? "",
    createdAt: doc.createdAt ?? new Date().toISOString(),
    updatedAt: doc.updatedAt ?? new Date().toISOString(),
  };
}

export class EmergencyDoctorsRepository {
  async findAll(search?: string): Promise<EmergencyDoctorEntity[]> {
    const db = await getDb();
    const query = search
      ? {
          $or: [
            { name: { $regex: search, $options: "i" } },
            { email: { $regex: search, $options: "i" } },
            { specialization: { $regex: search, $options: "i" } },
            { hospital: { $regex: search, $options: "i" } },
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

  async findById(id: string): Promise<EmergencyDoctorEntity | null> {
    if (!ObjectId.isValid(id)) return null;
    const db = await getDb();
    const doc = await db.collection(COLLECTION).findOne({ _id: new ObjectId(id) });
    return doc ? mapDoc(doc) : null;
  }

  async create(
    data: Omit<EmergencyDoctorEntity, "id">
  ): Promise<EmergencyDoctorEntity> {
    const db = await getDb();
    const result = await db.collection(COLLECTION).insertOne(data);
    return { ...data, id: result.insertedId.toString() };
  }

  async update(
    id: string,
    data: UpdateEmergencyDoctorInput
  ): Promise<EmergencyDoctorEntity | null> {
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
