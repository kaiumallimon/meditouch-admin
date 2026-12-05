import { ObjectId, type Document } from "mongodb";
import { getDb } from "@/core/db/mongodb";
import { AppError } from "@/core/http/response";
import {
  createAddressSchema,
  updateAddressSchema,
  type UserAddressEntity,
} from "./addresses.schema";

const ADDRESSES_COLLECTION = "user_addresses";

function mapAddressDoc(doc: Document): UserAddressEntity {
  return {
    id: String(doc._id),
    userId: String(doc.userId ?? ""),
    label: String(doc.label ?? "Home"),
    recipientName: String(doc.recipientName ?? ""),
    phone: String(doc.phone ?? ""),
    isInsideDhaka: Boolean(doc.isInsideDhaka ?? true),
    area: String(doc.area ?? ""),
    streetAddress: String(doc.streetAddress ?? ""),
    isDefault: Boolean(doc.isDefault ?? false),
    createdAt:
      doc.createdAt instanceof Date
        ? doc.createdAt.toISOString()
        : String(doc.createdAt ?? new Date().toISOString()),
  };
}

export class AddressesService {
  async listByUser(userId: string): Promise<UserAddressEntity[]> {
    const db = await getDb();
    const docs = await db
      .collection(ADDRESSES_COLLECTION)
      .find({ userId })
      .sort({ isDefault: -1, createdAt: -1 })
      .toArray();
    return docs.map(mapAddressDoc);
  }

  async getById(userId: string, id: string): Promise<UserAddressEntity> {
    if (!ObjectId.isValid(id)) {
      throw new AppError(404, "Address not found", "ADDRESS_NOT_FOUND");
    }
    const db = await getDb();
    const doc = await db
      .collection(ADDRESSES_COLLECTION)
      .findOne({ _id: new ObjectId(id), userId });
    if (!doc) {
      throw new AppError(404, "Address not found", "ADDRESS_NOT_FOUND");
    }
    return mapAddressDoc(doc);
  }

  async create(userId: string, rawInput: unknown): Promise<UserAddressEntity> {
    const input = createAddressSchema.parse(rawInput);
    const db = await getDb();
    const col = db.collection(ADDRESSES_COLLECTION);

    const existingCount = await col.countDocuments({ userId });
    const isDefault = existingCount === 0 ? true : input.isDefault;

    if (isDefault) {
      await col.updateMany({ userId }, { $set: { isDefault: false } });
    }

    const now = new Date();
    const doc = {
      userId,
      label: input.label,
      recipientName: input.recipientName,
      phone: input.phone,
      isInsideDhaka: input.isInsideDhaka,
      area: input.area,
      streetAddress: input.streetAddress,
      isDefault,
      createdAt: now,
    };

    const result = await col.insertOne(doc);
    return mapAddressDoc({ _id: result.insertedId, ...doc });
  }

  async update(
    userId: string,
    id: string,
    rawInput: unknown
  ): Promise<UserAddressEntity> {
    if (!ObjectId.isValid(id)) {
      throw new AppError(404, "Address not found", "ADDRESS_NOT_FOUND");
    }
    const input = updateAddressSchema.parse(rawInput);
    const db = await getDb();
    const col = db.collection(ADDRESSES_COLLECTION);

    if (input.isDefault) {
      await col.updateMany({ userId }, { $set: { isDefault: false } });
    }

    const updated = await col.findOneAndUpdate(
      { _id: new ObjectId(id), userId },
      { $set: input },
      { returnDocument: "after" }
    );
    if (!updated) {
      throw new AppError(404, "Address not found", "ADDRESS_NOT_FOUND");
    }
    return mapAddressDoc(updated);
  }

  async remove(userId: string, id: string): Promise<void> {
    if (!ObjectId.isValid(id)) {
      throw new AppError(404, "Address not found", "ADDRESS_NOT_FOUND");
    }
    const db = await getDb();
    const res = await db
      .collection(ADDRESSES_COLLECTION)
      .deleteOne({ _id: new ObjectId(id), userId });
    if (res.deletedCount === 0) {
      throw new AppError(404, "Address not found", "ADDRESS_NOT_FOUND");
    }
  }
}
