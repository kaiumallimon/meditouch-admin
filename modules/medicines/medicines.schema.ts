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
