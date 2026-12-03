import { ObjectId, type Document } from "mongodb";
import { getDb } from "@/core/db/mongodb";
import type { NurseEntity } from "./nurses.types";
import type { UpdateNurseInput } from "./nurses.schema";

const COLLECTION = "nurses";

function mapDoc(doc: Document): NurseEntity {
  return {
    id: doc._id.toString(),
    name: doc.name ?? "",
    email: doc.email ?? "",
    phone: doc.phone ?? "",
    district: doc.district ?? "",
    charge: Number(doc.charge ?? 0),
    gender: doc.gender ?? "Other",
    dob: doc.dob ?? "",
    image: doc.image ?? "",
    degrees: Array.isArray(doc.degrees) ? doc.degrees : [],
    createdAt: doc.createdAt ?? new Date().toISOString(),
    updatedAt: doc.updatedAt ?? new Date().toISOString(),
  };
}

export class NursesRepository {
  async findAll(search?: string): Promise<NurseEntity[]> {
    const db = await getDb();
    const query = search
      ? {
          $or: [
            { name: { $regex: search, $options: "i" } },
            { email: { $regex: search, $options: "i" } },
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

  async delete(id: string): Promise<boolean> {
    if (!ObjectId.isValid(id)) return false;
    const db = await getDb();
    const res = await db.collection(COLLECTION).deleteOne({ _id: new ObjectId(id) });
    return res.deletedCount === 1;
  }
}
