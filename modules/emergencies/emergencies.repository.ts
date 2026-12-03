import { ObjectId, type Document } from "mongodb";
import { getDb } from "@/core/db/mongodb";
import type { EmergencyEntity, EmergencyStatus } from "./emergencies.types";

const COLLECTION = "emergencies";

function mapDoc(doc: Document): EmergencyEntity {
  const loc = doc.location ?? {};
  return {
    id: doc._id.toString(),
    userId: doc.userId ?? "",
    userName: doc.userName ?? "Unknown User",
    userEmail: doc.userEmail ?? "",
    userPhone: doc.userPhone ?? "",
    userImage: doc.userImage ?? "",
    service: doc.service ?? "Emergency Assistance",
    status: doc.status === "done" ? "done" : "pending",
    location: {
      lat: Number(loc.lat ?? loc.latitude ?? 23.8103),
      lng: Number(loc.lng ?? loc.longitude ?? 90.4125),
      address: loc.address ?? undefined,
    },
    requestTime: doc.requestTime ?? new Date().toISOString(),
  };
}

export class EmergenciesRepository {
  async findAll(search?: string): Promise<EmergencyEntity[]> {
    const db = await getDb();
    const query = search
      ? {
          $or: [
            { userName: { $regex: search, $options: "i" } },
            { userEmail: { $regex: search, $options: "i" } },
            { service: { $regex: search, $options: "i" } },
            { status: { $regex: search, $options: "i" } },
          ],
        }
      : {};

    const docs = await db
      .collection(COLLECTION)
      .find(query)
      .sort({ requestTime: -1 })
      .toArray();
    return docs.map(mapDoc);
  }

  async countPending(): Promise<number> {
    const db = await getDb();
    return db.collection(COLLECTION).countDocuments({ status: "pending" });
  }

  async updateStatus(
    id: string,
    status: EmergencyStatus
  ): Promise<EmergencyEntity | null> {
    if (!ObjectId.isValid(id)) return null;
    const db = await getDb();
    const res = await db.collection(COLLECTION).findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: { status } },
      { returnDocument: "after" }
    );
    return res ? mapDoc(res) : null;
  }
}
