import { z } from "zod";

export const addCartItemSchema = z.object({
  medicineId: z.string().trim().min(1, "medicineId is required").max(100),
  unitLabel: z.string().trim().min(1).max(80).default("Unit"),
  unitSize: z.coerce.number().positive().default(1),
  quantity: z.coerce.number().int().min(1).max(99).default(1),
  expectedVersion: z.coerce.number().int().min(0).optional(),
});

export const updateCartItemSchema = z.object({
  medicineId: z.string().trim().min(1, "medicineId is required").max(100),
  unitLabel: z.string().trim().min(1).max(80).default("Unit"),
  quantity: z.coerce.number().int().min(0).max(99),
  expectedVersion: z.coerce.number().int().min(0).optional(),
});

export const removeCartItemSchema = z.object({
  medicineId: z.string().trim().min(1, "medicineId is required").max(100),
  unitLabel: z.string().trim().min(1).max(80).default("Unit"),
  expectedVersion: z.coerce.number().int().min(0).optional(),
});

export const syncCartSchema = z.object({
  items: z
    .array(
      z.object({
        medicineId: z.string().trim().min(1).max(100),
        unitLabel: z.string().trim().min(1).max(80).default("Unit"),
        unitSize: z.coerce.number().positive().default(1),
        quantity: z.coerce.number().int().min(1).max(99),
      })
    )
    .max(100)
    .default([]),
});

export type AddCartItemInput = z.infer<typeof addCartItemSchema>;
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;
export type RemoveCartItemInput = z.infer<typeof removeCartItemSchema>;
export type SyncCartInput = z.infer<typeof syncCartSchema>;
