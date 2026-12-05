import { ObjectId, type Document } from "mongodb";
import { getDb } from "@/core/db/mongodb";
import type { OrderEntity, OrderStatus } from "./orders.types";

const COLLECTION = "orders";

function normalizeStatus(raw: unknown): OrderStatus {
  switch (raw) {
    case "Confirmed":
      return "Confirmed";
    case "Out for Delivery":
      return "Out for Delivery";
    case "Delivered":
      return "Delivered";
    default:
      return "Pending";
  }
}

function mapDoc(doc: Document): OrderEntity {
  const id = doc._id.toString();
  return {
    id,
    orderNumber: String(doc.orderNumber ?? `MT-${id.slice(-6).toUpperCase()}`),
    userId: doc.userId ?? "",
    userName: doc.userName ?? "Customer",
    userEmail: doc.userEmail ?? "",
    userPhone: doc.userPhone ? String(doc.userPhone) : undefined,
    userAddress: doc.userAddress ?? "",
    isInsideDhaka:
      typeof doc.isInsideDhaka === "boolean" ? doc.isInsideDhaka : undefined,
    deliveryType: doc.deliveryType ? String(doc.deliveryType) : undefined,
    deliveryFee:
      typeof doc.deliveryFee === "number" ? doc.deliveryFee : undefined,
    isExpressDelivery: Boolean(doc.isExpressDelivery ?? false),
    estimatedDelivery: doc.estimatedDelivery
      ? String(doc.estimatedDelivery)
      : undefined,
    paymentMethod: doc.paymentMethod ?? "Cash on Delivery",
    paymentStatus: doc.paymentStatus ?? "Pending",
    orderStatus: normalizeStatus(doc.orderStatus),
    subtotal: typeof doc.subtotal === "number" ? doc.subtotal : undefined,
    discountTotal:
      typeof doc.discountTotal === "number" ? doc.discountTotal : undefined,
    vatAmount: typeof doc.vatAmount === "number" ? doc.vatAmount : undefined,
    extraChargeLabel: doc.extraChargeLabel
      ? String(doc.extraChargeLabel)
      : undefined,
    extraChargeAmount:
      typeof doc.extraChargeAmount === "number"
        ? doc.extraChargeAmount
        : undefined,
    totalPrice: Number(doc.totalPrice ?? 0),
    bkashPaymentId: doc.bkashPaymentId
      ? String(doc.bkashPaymentId)
      : undefined,
    bkashTrxId: doc.bkashTrxId ? String(doc.bkashTrxId) : undefined,
    orderedItems: Array.isArray(doc.orderedItems) ? doc.orderedItems : [],
    orderDate:
      doc.orderDate instanceof Date
        ? doc.orderDate.toISOString()
        : String(doc.orderDate ?? new Date().toISOString()),
    deliveryTime: doc.deliveryTime ?? undefined,
  };
}

export class OrdersRepository {
  async findByStatus(
    status?: OrderStatus,
    search?: string
  ): Promise<OrderEntity[]> {
    const db = await getDb();
    const filter: Record<string, unknown> = {};
    if (status === "Delivered") {
      filter.orderStatus = "Delivered";
    } else if (status === "Pending") {
      filter.orderStatus = { $ne: "Delivered" };
    } else if (status) {
      filter.orderStatus = status;
    }

    if (search) {
      filter.$or = [
        { orderNumber: { $regex: search, $options: "i" } },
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
    const update: Record<string, unknown> = {
      orderStatus,
      ...(orderStatus === "Delivered"
        ? { deliveryTime: new Date().toISOString() }
        : {}),
    };
    const updated = await db
      .collection(COLLECTION)
      .findOneAndUpdate(
        { _id: new ObjectId(id) },
        { $set: update },
        { returnDocument: "after" }
      );
    return updated ? mapDoc(updated) : null;
  }
}
