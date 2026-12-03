import { AppError } from "@/core/http/response";
import { MedicinesRepository } from "./medicines.repo";
import {
  medicinesQuerySchema,
  updateMedicineInventoryPricingSchema,
  type MedicinesQueryInput,
  type UpdateMedicineInventoryPricingInput,
} from "./medicines.schema";
import type {
  MedicineCardItem,
  MedicineDetailEntity,
  PaginatedMedicinesResult,
} from "./medicines.types";

export class MedicinesService {
  constructor(private readonly repo = new MedicinesRepository()) {}

  async listPaginated(
    rawQuery: Partial<Record<keyof MedicinesQueryInput, unknown>>
  ): Promise<PaginatedMedicinesResult> {
    const parsed = medicinesQuerySchema.parse(rawQuery);
    return this.repo.findPaginated(parsed);
  }

  async getMedicineDetail(idOrSlug: string): Promise<MedicineDetailEntity> {
    const detail = await this.repo.findDetailByIdOrSlug(idOrSlug);
    if (!detail) {
      throw new AppError(404, "Medicine not found", "NOT_FOUND");
    }
    return detail;
  }

  async updateInventoryAndPricing(
    idOrSlug: string,
    rawInput: UpdateMedicineInventoryPricingInput
  ): Promise<MedicineCardItem> {
    const parsed = updateMedicineInventoryPricingSchema.parse(rawInput);
    const hasPacks = parsed.unitPrices && parsed.unitPrices.length > 0;
    const syncedUnitPrice = hasPacks
      ? parsed.unitPrices![0].price
      : parsed.unitPrice;
    const syncedPackSize = hasPacks ? parsed.unitPrices![0].unit : undefined;
    const effectiveInStock =
      parsed.stockCount > 0 && (parsed.inStock ?? true);
    const effectiveAvailable = parsed.isAvailable ?? effectiveInStock;
    const effectiveDiscountable =
      parsed.isDiscountable ?? parsed.discountValue > 0;

    const updated = await this.repo.updateInventoryAndPricing(idOrSlug, {
      stockCount: parsed.stockCount,
      inStock: effectiveInStock,
      isAvailable: effectiveAvailable,
      unitPrice: syncedUnitPrice,
      packSize: syncedPackSize,
      unitPrices: hasPacks
        ? parsed.unitPrices!.map((u) => ({
            id: u.id ?? null,
            unit: u.unit,
            unitSize: u.unitSize,
            price: u.price,
          }))
        : undefined,
      discountType: parsed.discountType,
      discountValue: parsed.discountValue,
      isDiscountable: effectiveDiscountable,
      rxRequired: parsed.rxRequired,
    });

    if (!updated) {
      throw new AppError(404, "Medicine not found", "NOT_FOUND");
    }
    return updated;
  }
}
