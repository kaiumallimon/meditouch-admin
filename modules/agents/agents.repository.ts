import { ObjectId, type Document } from "mongodb";
import { getDb } from "@/core/db/mongodb";
import type { AgentEntity } from "./agents.types";
import type { UpdateAgentInput } from "./agents.schema";

const COLLECTION = "agents";

function mapDoc(doc: Document): AgentEntity {
  return {
    id: doc._id.toString(),
    userId: doc.userId ?? "",
    name: doc.name ?? "",
    email: doc.email ?? "",
    phone: doc.phone ?? "",
    address: doc.address ?? "",
    dob: doc.dob ?? "",
    gender: doc.gender ?? "Other",
    image: doc.image ?? "",
    createdAt: doc.createdAt ?? new Date().toISOString(),
    updatedAt: doc.updatedAt ?? new Date().toISOString(),
  };
}

export class AgentsRepository {
  async findAll(search?: string): Promise<AgentEntity[]> {
    const db = await getDb();
    const query = search
      ? {
          $or: [
            { name: { $regex: search, $options: "i" } },
            { email: { $regex: search, $options: "i" } },
            { address: { $regex: search, $options: "i" } },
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

  async create(data: Omit<AgentEntity, "id">): Promise<AgentEntity> {
    const db = await getDb();
    const result = await db.collection(COLLECTION).insertOne(data);
    return { ...data, id: result.insertedId.toString() };
  }

  async update(id: string, data: UpdateAgentInput): Promise<AgentEntity | null> {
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
