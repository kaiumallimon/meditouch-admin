import { z } from "zod";

export const medicinesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
  q: z.string().trim().max(120).optional(),
  category: z.string().trim().max(100).optional(),
  dosageForm: z.string().trim().max(100).optional(),
  manufacturer: z.string().trim().max(120).optional(),
  rx: z.enum(["all", "rx", "otc"]).default("all"),
  stock: z.enum(["all", "in_stock", "out_of_stock"]).default("all"),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  sort: z
    .enum([
      "featured",
      "name_asc",
      "name_desc",
      "price_asc",
      "price_desc",
      "discount_desc",
    ])
    .default("featured"),
});

export type MedicinesQueryInput = z.infer<typeof medicinesQuerySchema>;

export const medicineUnitPriceSchema = z.object({
  id: z.union([z.number(), z.string(), z.null()]).optional().default(null),
  unit: z.string().trim().min(1, "Unit label is required").max(60),
  unitSize: z.coerce.number().positive("Unit size must be positive"),
  price: z.coerce.number().min(0, "Price cannot be negative").max(1_000_000),
});

export const updateMedicineInventoryPricingSchema = z
  .object({
    stockCount: z.coerce.number().int().min(0).max(1_000_000),
    inStock: z.boolean().optional(),
    isAvailable: z.boolean().optional(),
    unitPrice: z.coerce.number().min(0).max(1_000_000),
    unitPrices: z.array(medicineUnitPriceSchema).optional(),
    discountType: z.enum(["Percentage", "Fixed"]).default("Percentage"),
    discountValue: z.coerce.number().min(0).max(1_000_000).default(0),
    isDiscountable: z.boolean().optional(),
    rxRequired: z.boolean().optional(),
  })
  .superRefine((val, ctx) => {
    const basePrice = val.unitPrices?.[0]?.price ?? val.unitPrice;
    if (val.discountType === "Percentage" && val.discountValue > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountValue"],
        message: "Percentage discount cannot exceed 100%",
      });
    }
    if (val.discountType === "Fixed" && val.discountValue > basePrice) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountValue"],
        message: "Fixed discount cannot exceed the base unit price",
      });
    }
  });

export type UpdateMedicineInventoryPricingInput = z.infer<
  typeof updateMedicineInventoryPricingSchema
>;
