import { ObjectId, type Document } from "mongodb";
import { getDb } from "@/core/db/mongodb";
import type { OrderEntity, OrderStatus } from "./orders.types";

const COLLECTION = "orders";

function mapDoc(doc: Document): OrderEntity {
  return {
    id: doc._id.toString(),
    userId: doc.userId ?? "",
    userName: doc.userName ?? "Customer",
    userEmail: doc.userEmail ?? "",
    userAddress: doc.userAddress ?? "",
    paymentMethod: doc.paymentMethod ?? "Cash on Delivery",
    paymentStatus: doc.paymentStatus ?? "Pending",
    orderStatus: doc.orderStatus === "Delivered" ? "Delivered" : "Pending",
    totalPrice: Number(doc.totalPrice ?? 0),
    orderedItems: Array.isArray(doc.orderedItems) ? doc.orderedItems : [],
    orderDate: doc.orderDate ?? new Date().toISOString(),
    deliveryTime: doc.deliveryTime ?? undefined,
  };
}

export class OrdersRepository {
  async findByStatus(status?: OrderStatus, search?: string): Promise<OrderEntity[]> {
    const db = await getDb();
    const filter: Record<string, unknown> = {};
    if (status) {
      filter.orderStatus = status;
    }
    if (search) {
      filter.$or = [
        { userName: { $regex: search, $options: "i" } },
        { userEmail: { $regex: search, $options: "i" } },
        { userAddress: { $regex: search, $options: "i" } },
        { paymentMethod: { $regex: search, $options: "i" } },
      ];
    }

    const docs = await db
      .collection(COLLECTION)
      .find(filter)
      .sort({ orderDate: -1 })
      .toArray();
    return docs.map(mapDoc);
  }

  async updateStatus(
    id: string,
    orderStatus: OrderStatus
  ): Promise<OrderEntity | null> {
    if (!ObjectId.isValid(id)) return null;
    const db = await getDb();
    const updateFields: Record<string, unknown> = { orderStatus };
    if (orderStatus === "Delivered") {
      updateFields.deliveryTime = new Date().toISOString();
      updateFields.paymentStatus = "Paid";
    }

    const res = await db
      .collection(COLLECTION)
      .findOneAndUpdate(
        { _id: new ObjectId(id) },
        { $set: updateFields },
        { returnDocument: "after" }
      );
    return res ? mapDoc(res) : null;
  }
}
