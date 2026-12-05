import { ObjectId, type ClientSession, type Db, type Document } from "mongodb";
import { z } from "zod";
import { getDb, runWithTransaction } from "@/core/db/mongodb";
import { AppError } from "@/core/http/response";
import { AddressesService } from "@/modules/addresses/addresses.service";
import { CartService } from "@/modules/cart/cart.service";

export const deliveryTypeSchema = z.enum([
  "inside_dhaka",
  "outside_dhaka",
  "express_24h",
]);

export type DeliveryType = z.infer<typeof deliveryTypeSchema>;

export const checkoutInputSchema = z.object({
  addressId: z.string().trim().min(1, "Delivery address is required"),
  deliveryType: deliveryTypeSchema,
  paymentMethod: z.enum(["cod", "bkash"]).default("cod"),
});

export interface UserOrderItem {
  medicineId: string;
  medicineName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  image?: string;
}

export interface UserOrderEntity {
  id: string;
  orderNumber: string;
  userId: string;
  userName: string;
  userEmail: string;
  userPhone: string;
  userAddress: string;
  isInsideDhaka: boolean;
  deliveryType: DeliveryType;
  deliveryFee: number;
  isExpressDelivery: boolean;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  subtotal: number;
  discountTotal: number;
  vatAmount: number;
  extraChargeLabel: string;
  extraChargeAmount: number;
  totalPrice: number;
  bkashPaymentId?: string;
  bkashTrxId?: string;
  orderedItems: UserOrderItem[];
  orderDate: string;
  estimatedDelivery: string;
}

function mapUserOrderDoc(doc: Document): UserOrderEntity {
  const id = String(doc._id);
  return {
    id,
    orderNumber: String(doc.orderNumber ?? `MT-${id.slice(-6).toUpperCase()}`),
    userId: String(doc.userId ?? ""),
    userName: String(doc.userName ?? "Customer"),
    userEmail: String(doc.userEmail ?? ""),
    userPhone: String(doc.userPhone ?? ""),
    userAddress: String(doc.userAddress ?? ""),
    isInsideDhaka: Boolean(doc.isInsideDhaka ?? true),
    deliveryType: (doc.deliveryType as DeliveryType) ?? "inside_dhaka",
    deliveryFee: Number(doc.deliveryFee ?? 0),
    isExpressDelivery: Boolean(doc.isExpressDelivery ?? false),
    paymentMethod: String(doc.paymentMethod ?? "Cash on Delivery"),
    paymentStatus: String(doc.paymentStatus ?? "Unpaid"),
    orderStatus: String(doc.orderStatus ?? "Pending"),
    subtotal: Number(doc.subtotal ?? doc.totalPrice ?? 0),
    discountTotal: Number(doc.discountTotal ?? 0),
    vatAmount: Number(doc.vatAmount ?? 0),
    extraChargeLabel: String(doc.extraChargeLabel ?? ""),
    extraChargeAmount: Number(doc.extraChargeAmount ?? 0),
    totalPrice: Number(doc.totalPrice ?? 0),
    bkashPaymentId: doc.bkashPaymentId ? String(doc.bkashPaymentId) : undefined,
    bkashTrxId: doc.bkashTrxId ? String(doc.bkashTrxId) : undefined,
    orderedItems: Array.isArray(doc.orderedItems) ? doc.orderedItems : [],
    orderDate:
      doc.orderDate instanceof Date
        ? doc.orderDate.toISOString()
        : String(doc.orderDate ?? new Date().toISOString()),
    estimatedDelivery: String(
      doc.estimatedDelivery ??
        (doc.isExpressDelivery
          ? "Within 24 hours (Express)"
          : doc.isInsideDhaka
          ? "1–2 business days"
          : "3–5 business days")
    ),
  };
}

export class CheckoutService {
  private readonly addressesService = new AddressesService();
  private readonly cartService = new CartService();

  async prepareCheckout(
    userId: string,
    addressId: string,
    requestedDeliveryType: DeliveryType
  ) {
    const [address, cart] = await Promise.all([
      this.addressesService.getById(userId, addressId),
      this.cartService.getCart(userId),
    ]);

    if (cart.items.length === 0) {
      throw new AppError(400, "Your cart is empty.", "EMPTY_CART");
    }
    if (cart.hasStockIssues) {
      throw new AppError(
        400,
        "Please resolve out-of-stock or unavailable items in your cart first.",
        "CART_STOCK_ISSUE"
      );
    }

    let deliveryType: DeliveryType = requestedDeliveryType;
    if (!address.isInsideDhaka) {
      deliveryType = "outside_dhaka";
    } else if (
      deliveryType === "express_24h" &&
      !cart.charges.expressDeliveryEnabled
    ) {
      deliveryType = "inside_dhaka";
    } else if (deliveryType === "outside_dhaka" && address.isInsideDhaka) {
      deliveryType = "inside_dhaka";
    }

    const deliveryFee =
      deliveryType === "express_24h"
        ? cart.charges.expressDeliveryFee
        : deliveryType === "inside_dhaka"
        ? cart.charges.deliveryInsideDhaka
        : cart.charges.deliveryOutsideDhaka;

    const totalPayable = Number((cart.payableTotal + deliveryFee).toFixed(2));

    return {
      address,
      cart,
      deliveryType,
      deliveryFee,
      totalPayable,
    };
  }

  async createOrderFromCart(params: {
    userId: string;
    userEmail: string;
    userName: string;
    addressId: string;
    deliveryType: DeliveryType;
    paymentMethodLabel: string;
    paymentStatus: "Paid" | "Unpaid";
    bkashPaymentId?: string;
    bkashTrxId?: string;
    idempotencyKey?: string | null;
  }): Promise<UserOrderEntity> {
    const db = await getDb();

    if (params.idempotencyKey) {
      const existingIdemp = await db
        .collection("order_idempotency")
        .findOne({ userId: params.userId, key: params.idempotencyKey });
      if (existingIdemp?.orderId) {
        const existingOrder = await db
          .collection("orders")
          .findOne({ _id: new ObjectId(String(existingIdemp.orderId)) });
        if (existingOrder) return mapUserOrderDoc(existingOrder);
      }
    }

    const prepared = await this.prepareCheckout(
      params.userId,
      params.addressId,
      params.deliveryType
    );

    const { address, cart, deliveryType, deliveryFee, totalPayable } = prepared;
    const isExpress = deliveryType === "express_24h";
    const formattedAddress = `${address.recipientName} (${address.phone}) — ${address.streetAddress}, ${address.area}${
      address.isInsideDhaka ? ", Dhaka City" : ""
    }`;

    const createdOrder = await runWithTransaction(
      async (txDb: Db, session?: ClientSession) => {
        // Atomically verify and deduct stock per item
        for (const item of cart.items) {
          const medFilter = ObjectId.isValid(item.medicineId)
            ? {
                _id: new ObjectId(item.medicineId),
                $or: [
                  { stock_count: { $gte: item.quantity } },
                  { stock_count: { $exists: false } },
                ],
              }
            : { slug: item.medicineId };

          const deducted = await txDb.collection("medicines").findOneAndUpdate(
            medFilter,
            { $inc: { stock_count: -item.quantity } },
            { session, returnDocument: "after" }
          );

          if (!deducted) {
            throw new AppError(
              409,
              `${item.medicineName} no longer has enough stock.`,
              "INSUFFICIENT_STOCK"
            );
          }
        }

        const now = new Date();
        const orderNumber = `MT-${now.getTime().toString().slice(-6)}`;
        const orderDoc = {
          orderNumber,
          userId: params.userId,
          userName: address.recipientName || params.userName,
          userEmail: params.userEmail,
          userPhone: address.phone,
          userAddress: formattedAddress,
          isInsideDhaka: address.isInsideDhaka,
          deliveryType,
          deliveryFee,
          isExpressDelivery: isExpress,
          paymentMethod: params.paymentMethodLabel,
          paymentStatus: params.paymentStatus,
          orderStatus: "Pending",
          subtotal: cart.subtotal,
          discountTotal: cart.discountTotal,
          vatAmount: cart.vatAmount,
          extraChargeLabel: cart.extraChargeLabel,
          extraChargeAmount: cart.extraChargeAmount,
          totalPrice: totalPayable,
          ...(params.bkashPaymentId
            ? { bkashPaymentId: params.bkashPaymentId }
            : {}),
          ...(params.bkashTrxId ? { bkashTrxId: params.bkashTrxId } : {}),
          orderedItems: cart.items.map((item) => ({
            medicineId: item.medicineId,
            medicineName: item.medicineName,
            unit: item.unitLabel,
            quantity: item.quantity,
            unitPrice: item.finalUnitPrice,
            image: item.image,
          })),
          orderDate: now,
          estimatedDelivery: isExpress
            ? "Within 24 hours (Express)"
            : address.isInsideDhaka
            ? "1–2 business days"
            : "3–5 business days",
        };

        const inserted = await txDb
          .collection("orders")
          .insertOne(orderDoc, { session });

        // Clear user cart
        await txDb.collection("carts").updateOne(
          { userId: params.userId },
          { $set: { items: [], updatedAt: now }, $inc: { version: 1 } },
          { session }
        );

        return mapUserOrderDoc({ _id: inserted.insertedId, ...orderDoc });
      }
    );

    if (params.idempotencyKey) {
      await db
        .collection("order_idempotency")
        .insertOne({
          userId: params.userId,
          key: params.idempotencyKey,
          orderId: createdOrder.id,
          createdAt: new Date(),
        })
        .catch(() => {});
    }

    return createdOrder;
  }

  async listUserOrders(userId: string): Promise<UserOrderEntity[]> {
    const db = await getDb();
    const docs = await db
      .collection("orders")
      .find({ userId })
      .sort({ orderDate: -1 })
      .limit(50)
      .toArray();
    return docs.map(mapUserOrderDoc);
  }

  async getUserOrderById(
    userId: string,
    orderId: string
  ): Promise<UserOrderEntity> {
    if (!ObjectId.isValid(orderId)) {
      throw new AppError(404, "Order not found", "ORDER_NOT_FOUND");
    }
    const db = await getDb();
    const doc = await db
      .collection("orders")
      .findOne({ _id: new ObjectId(orderId), userId });
    if (!doc) {
      throw new AppError(404, "Order not found", "ORDER_NOT_FOUND");
    }
    return mapUserOrderDoc(doc);
  }
}
