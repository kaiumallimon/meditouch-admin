import { z } from "zod";

export const updateCommerceChargesSchema = z.object({
  deliveryInsideDhaka: z.coerce.number().min(0).max(100_000),
  deliveryOutsideDhaka: z.coerce.number().min(0).max(100_000),
  expressDeliveryFee: z.coerce.number().min(0).max(100_000),
  expressDeliveryEnabled: z.boolean().default(true),
  vatPercentage: z.coerce.number().min(0).max(100),
  extraChargeLabel: z.string().trim().max(80).default(""),
  extraChargeAmount: z.coerce.number().min(0).max(100_000),
});

export type UpdateCommerceChargesInput = z.infer<
  typeof updateCommerceChargesSchema
>;

export interface CommerceChargesConfig {
  deliveryInsideDhaka: number;
  deliveryOutsideDhaka: number;
  expressDeliveryFee: number;
  expressDeliveryEnabled: boolean;
  vatPercentage: number;
  extraChargeLabel: string;
  extraChargeAmount: number;
  updatedAt: string;
}
