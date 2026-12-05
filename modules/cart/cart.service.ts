import { ObjectId, type Document } from "mongodb";
import { getDb } from "@/core/db/mongodb";
import { AppError } from "@/core/http/response";
import { ChargesSettingsService } from "@/modules/settings/charges.service";
import {
  addCartItemSchema,
  removeCartItemSchema,
  syncCartSchema,
  updateCartItemSchema,
} from "./cart.schema";
import type {
  CartDoc,
  CartItemStored,
  CartItemWarning,
  HydratedCart,
  HydratedCartItem,
} from "./cart.types";

const CARTS_COLLECTION = "carts";
const MEDICINES_COLLECTION = "medicines";
const CART_IDEMPOTENCY_COLLECTION = "cart_idempotency";

function computeDiscountedUnitPrice(
  basePrice: number,
  discountType: string,
  discountValue: number
): number {
  if (discountValue <= 0 || basePrice <= 0) return basePrice;
  if (discountType.toLowerCase() === "percentage") {
    return Math.max(0, Number((basePrice * (1 - discountValue / 100)).toFixed(2)));
  }
  return Math.max(0, Number((basePrice - discountValue).toFixed(2)));
}

function resolveUnitPrice(doc: Document, unitLabel: string): number {
  const unitPrices = Array.isArray(doc.unit_prices) ? doc.unit_prices : [];
  const matched = unitPrices.find(
    (u) =>
      typeof u?.unit === "string" &&
      u.unit.trim().toLowerCase() === unitLabel.trim().toLowerCase()
  );
  if (matched && typeof matched.price === "number") {
    return matched.price;
  }
  if (unitPrices[0] && typeof unitPrices[0].price === "number") {
    return unitPrices[0].price;
  }
  return typeof doc.unit_price === "number" ? doc.unit_price : 0;
}

export class CartService {
  private readonly chargesService = new ChargesSettingsService();

  private async findMedicineById(id: string): Promise<Document | null> {
    const db = await getDb();
    const filter = ObjectId.isValid(id)
      ? { $or: [{ _id: new ObjectId(id) }, { slug: id }] }
      : { slug: id };
    return db.collection(MEDICINES_COLLECTION).findOne(filter);
  }

  private async getOrCreateCartDoc(userId: string): Promise<CartDoc> {
    const db = await getDb();
    const col = db.collection<CartDoc>(CARTS_COLLECTION);
    const existing = await col.findOne({ userId });
    if (existing) return existing;

    const fresh: CartDoc = {
      userId,
      version: 0,
      items: [],
      updatedAt: new Date(),
    };
    try {
      await col.insertOne(fresh);
      return fresh;
    } catch {
      // Handle concurrent first-create race
      const retry = await col.findOne({ userId });
      if (retry) return retry;
      return fresh;
    }
  }

  private async hydrateCart(cart: CartDoc): Promise<HydratedCart> {
    const db = await getDb();
    const medIds = cart.items.map((i) => i.medicineId);

    const objectIds = medIds
      .filter((id) => ObjectId.isValid(id))
      .map((id) => new ObjectId(id));

    const medDocs =
      medIds.length > 0
        ? await db
            .collection(MEDICINES_COLLECTION)
            .find({
              $or: [
                ...(objectIds.length > 0 ? [{ _id: { $in: objectIds } }] : []),
                { slug: { $in: medIds } },
              ],
            })
            .toArray()
        : [];

    const medById = new Map<string, Document>();
    for (const doc of medDocs) {
      medById.set(String(doc._id), doc);
      if (doc.slug) medById.set(String(doc.slug), doc);
    }

    const hydratedItems: HydratedCartItem[] = [];
    let itemCount = 0;
    let subtotal = 0;
    let grandTotal = 0;
    let rxRequiredCount = 0;
    let hasStockIssues = false;

    for (const item of cart.items) {
      const doc = medById.get(item.medicineId);
      if (!doc) {
        hasStockIssues = true;
        hydratedItems.push({
          medicineId: item.medicineId,
          slug: "",
          medicineName: "Unavailable Medicine",
          genericName: "",
          strength: "",
          dosageForm: "",
          manufacturer: "",
          image: "",
          unitLabel: item.unitLabel,
          unitSize: item.unitSize,
          quantity: item.quantity,
          unitPrice: 0,
          finalUnitPrice: 0,
          discountType: "Percentage",
          discountValue: 0,
          lineTotal: 0,
          originalLineTotal: 0,
          rxRequired: false,
          inStock: false,
          isAvailable: false,
          stockCount: 0,
          warning: "unavailable",
        });
        continue;
      }

      const unitPrice = resolveUnitPrice(doc, item.unitLabel);
      const discountType = String(doc.discount_type ?? "Percentage");
      const discountValue =
        typeof doc.discount_value === "number" ? doc.discount_value : 0;
      const finalUnitPrice = computeDiscountedUnitPrice(
        unitPrice,
        discountType,
        discountValue
      );

      const stockCount =
        typeof doc.stock_count === "number" ? doc.stock_count : 100;
      const isAvailable = doc.is_available !== false && doc.is_active !== false;
      const inStock = doc.in_stock !== false && stockCount > 0;
      const rxRequired = Boolean(doc.rx_required);

      let warning: CartItemWarning = null;
      if (!isAvailable) {
        warning = "unavailable";
        hasStockIssues = true;
      } else if (!inStock || stockCount <= 0) {
        warning = "out_of_stock";
        hasStockIssues = true;
      } else if (item.quantity > stockCount) {
        warning = "insufficient_stock";
        hasStockIssues = true;
      }

      const originalLineTotal = Number((unitPrice * item.quantity).toFixed(2));
      const lineTotal = Number((finalUnitPrice * item.quantity).toFixed(2));

      itemCount += item.quantity;
      subtotal += originalLineTotal;
      grandTotal += lineTotal;
      if (rxRequired) rxRequiredCount += 1;

      hydratedItems.push({
        medicineId: String(doc._id),
        slug: String(doc.slug ?? ""),
        medicineName: String(doc.medicine_name ?? doc.name ?? "Medicine"),
        genericName: String(doc.generic_name ?? ""),
        strength: String(doc.strength ?? ""),
        dosageForm: String(doc.dosage_form ?? ""),
        manufacturer: String(doc.manufacturer_name ?? doc.manufacturer ?? ""),
        image: String(doc.medicine_image ?? doc.image ?? ""),
        unitLabel: item.unitLabel,
        unitSize: item.unitSize,
        quantity: item.quantity,
        unitPrice,
        finalUnitPrice,
        discountType,
        discountValue,
        lineTotal,
        originalLineTotal,
        rxRequired,
        inStock,
        isAvailable,
        stockCount,
        warning,
      });
    }

    const discountTotal = Math.max(0, Number((subtotal - grandTotal).toFixed(2)));
    const charges = await this.chargesService.getCharges();
    const hasItems = hydratedItems.length > 0;
    const vatAmount = hasItems && charges.vatPercentage > 0
      ? Number(((grandTotal * charges.vatPercentage) / 100).toFixed(2))
      : 0;
    const extraChargeAmount =
      hasItems && charges.extraChargeAmount > 0
        ? Number(charges.extraChargeAmount.toFixed(2))
        : 0;
    const payableTotal = Number(
      (grandTotal + vatAmount + extraChargeAmount).toFixed(2)
    );

    return {
      userId: cart.userId,
      version: cart.version,
      items: hydratedItems,
      itemCount,
      uniqueCount: hydratedItems.length,
      subtotal: Number(subtotal.toFixed(2)),
      discountTotal,
      vatPercentage: charges.vatPercentage,
      vatAmount,
      extraChargeLabel: charges.extraChargeLabel,
      extraChargeAmount,
      grandTotal: Number(grandTotal.toFixed(2)),
      payableTotal,
      charges,
      rxRequiredCount,
      hasStockIssues,
      updatedAt: cart.updatedAt.toISOString(),
    };
  }

  private async assertExpectedVersion(
    cart: CartDoc,
    expectedVersion?: number
  ): Promise<void> {
    if (expectedVersion !== undefined && cart.version !== expectedVersion) {
      const latest = await this.hydrateCart(cart);
      throw new AppError(
        409,
        "Cart was updated on another session. Syncing latest cart.",
        "CART_VERSION_CONFLICT",
        { cart: latest }
      );
    }
  }

  async getCart(userId: string): Promise<HydratedCart> {
    const cart = await this.getOrCreateCartDoc(userId);
    return this.hydrateCart(cart);
  }

  async addItem(
    userId: string,
    rawInput: unknown,
    idempotencyKey?: string | null
  ): Promise<HydratedCart> {
    const input = addCartItemSchema.parse(rawInput);
    const db = await getDb();

    if (idempotencyKey) {
      const existing = await db
        .collection(CART_IDEMPOTENCY_COLLECTION)
        .findOne({ userId, key: idempotencyKey });
      if (existing) {
        return this.getCart(userId);
      }
    }

    const medDoc = await this.findMedicineById(input.medicineId);
    if (!medDoc) {
      throw new AppError(404, "Medicine not found", "MEDICINE_NOT_FOUND");
    }
    const canonicalId = String(medDoc._id);
    const stockCount =
      typeof medDoc.stock_count === "number" ? medDoc.stock_count : 100;
    const isAvailable =
      medDoc.is_available !== false && medDoc.is_active !== false;
    const inStock = medDoc.in_stock !== false && stockCount > 0;

    if (!isAvailable) {
      throw new AppError(
        400,
        "This medicine is currently unavailable.",
        "MEDICINE_UNAVAILABLE"
      );
    }
    if (!inStock) {
      throw new AppError(
        400,
        "This medicine is currently out of stock.",
        "OUT_OF_STOCK"
      );
    }

    const cart = await this.getOrCreateCartDoc(userId);
    await this.assertExpectedVersion(cart, input.expectedVersion);

    const items = [...cart.items];
    const idx = items.findIndex(
      (i) =>
        i.medicineId === canonicalId &&
        i.unitLabel.toLowerCase() === input.unitLabel.toLowerCase()
    );

    if (idx >= 0) {
      const nextQty = Math.min(stockCount, items[idx].quantity + input.quantity);
      if (nextQty <= items[idx].quantity && items[idx].quantity >= stockCount) {
        throw new AppError(
          400,
          `Only ${stockCount} unit(s) available in stock.`,
          "INSUFFICIENT_STOCK"
        );
      }
      items[idx] = { ...items[idx], quantity: nextQty };
    } else {
      const nextQty = Math.min(stockCount, input.quantity);
      items.push({
        medicineId: canonicalId,
        unitLabel: input.unitLabel,
        unitSize: input.unitSize,
        quantity: nextQty,
        addedAt: new Date(),
      });
    }

    const updated = await db
      .collection<CartDoc>(CARTS_COLLECTION)
      .findOneAndUpdate(
        { userId, version: cart.version },
        {
          $set: { items, updatedAt: new Date() },
          $inc: { version: 1 },
        },
        { returnDocument: "after" }
      );

    if (!updated) {
      const latest = await this.getCart(userId);
      throw new AppError(
        409,
        "Cart changed concurrently. Please retry.",
        "CART_VERSION_CONFLICT",
        { cart: latest }
      );
    }

    if (idempotencyKey) {
      await db
        .collection(CART_IDEMPOTENCY_COLLECTION)
        .insertOne({ userId, key: idempotencyKey, createdAt: new Date() })
        .catch(() => {});
    }

    return this.hydrateCart(updated);
  }

  async updateItemQuantity(
    userId: string,
    rawInput: unknown
  ): Promise<HydratedCart> {
    const input = updateCartItemSchema.parse(rawInput);
    const db = await getDb();
    const cart = await this.getOrCreateCartDoc(userId);
    await this.assertExpectedVersion(cart, input.expectedVersion);

    const medDoc = await this.findMedicineById(input.medicineId);
    const canonicalId = medDoc ? String(medDoc._id) : input.medicineId;
    const stockCount =
      medDoc && typeof medDoc.stock_count === "number"
        ? medDoc.stock_count
        : 100;

    const items = [...cart.items];
    const idx = items.findIndex(
      (i) =>
        (i.medicineId === canonicalId || i.medicineId === input.medicineId) &&
        i.unitLabel.toLowerCase() === input.unitLabel.toLowerCase()
    );

    if (idx < 0) {
      if (input.quantity === 0) return this.hydrateCart(cart);
      throw new AppError(404, "Cart item not found", "CART_ITEM_NOT_FOUND");
    }

    if (input.quantity <= 0) {
      items.splice(idx, 1);
    } else {
      items[idx] = {
        ...items[idx],
        quantity: Math.min(stockCount > 0 ? stockCount : input.quantity, input.quantity),
      };
    }

    const updated = await db
      .collection<CartDoc>(CARTS_COLLECTION)
      .findOneAndUpdate(
        { userId, version: cart.version },
        { $set: { items, updatedAt: new Date() }, $inc: { version: 1 } },
        { returnDocument: "after" }
      );

    if (!updated) {
      const latest = await this.getCart(userId);
      throw new AppError(
        409,
        "Cart changed concurrently. Syncing latest state.",
        "CART_VERSION_CONFLICT",
        { cart: latest }
      );
    }

    return this.hydrateCart(updated);
  }

  async removeItem(userId: string, rawInput: unknown): Promise<HydratedCart> {
    const input = removeCartItemSchema.parse(rawInput);
    return this.updateItemQuantity(userId, {
      medicineId: input.medicineId,
      unitLabel: input.unitLabel,
      quantity: 0,
      expectedVersion: input.expectedVersion,
    });
  }

  async syncCart(userId: string, rawInput: unknown): Promise<HydratedCart> {
    const input = syncCartSchema.parse(rawInput);
    const db = await getDb();
    const cart = await this.getOrCreateCartDoc(userId);

    if (input.items.length === 0) {
      return this.hydrateCart(cart);
    }

    const merged: CartItemStored[] = [...cart.items];
    for (const incoming of input.items) {
      const medDoc = await this.findMedicineById(incoming.medicineId);
      if (!medDoc || medDoc.is_available === false) continue;
      const canonicalId = String(medDoc._id);
      const stockCount =
        typeof medDoc.stock_count === "number" ? medDoc.stock_count : 100;
      if (stockCount <= 0 || medDoc.in_stock === false) continue;

      const idx = merged.findIndex(
        (i) =>
          i.medicineId === canonicalId &&
          i.unitLabel.toLowerCase() === incoming.unitLabel.toLowerCase()
      );
      if (idx >= 0) {
        merged[idx] = {
          ...merged[idx],
          quantity: Math.min(
            stockCount,
            Math.max(merged[idx].quantity, incoming.quantity)
          ),
        };
      } else {
        merged.push({
          medicineId: canonicalId,
          unitLabel: incoming.unitLabel,
          unitSize: incoming.unitSize,
          quantity: Math.min(stockCount, incoming.quantity),
          addedAt: new Date(),
        });
      }
    }

    const updated = await db
      .collection<CartDoc>(CARTS_COLLECTION)
      .findOneAndUpdate(
        { userId },
        { $set: { items: merged, updatedAt: new Date() }, $inc: { version: 1 } },
        { returnDocument: "after" }
      );

    return this.hydrateCart(updated ?? { ...cart, items: merged });
  }

  async clearCart(userId: string): Promise<HydratedCart> {
    const db = await getDb();
    const cart = await this.getOrCreateCartDoc(userId);
    const updated = await db
      .collection<CartDoc>(CARTS_COLLECTION)
      .findOneAndUpdate(
        { userId },
        { $set: { items: [], updatedAt: new Date() }, $inc: { version: 1 } },
        { returnDocument: "after" }
      );
    return this.hydrateCart(updated ?? { ...cart, items: [] });
  }
}
