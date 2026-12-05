import type { CommerceChargesConfig } from "@/modules/settings/charges.schema";

export interface CartItemStored {
  medicineId: string;
  unitLabel: string;
  unitSize: number;
  quantity: number;
  addedAt: Date;
}

export interface CartDoc {
  userId: string;
  version: number;
  items: CartItemStored[];
  updatedAt: Date;
}

export type CartItemWarning =
  | "out_of_stock"
  | "insufficient_stock"
  | "unavailable"
  | null;

export interface HydratedCartItem {
  medicineId: string;
  slug: string;
  medicineName: string;
  genericName: string;
  strength: string;
  dosageForm: string;
  manufacturer: string;
  image: string;
  unitLabel: string;
  unitSize: number;
  quantity: number;
  unitPrice: number;
  finalUnitPrice: number;
  discountType: string;
  discountValue: number;
  lineTotal: number;
  originalLineTotal: number;
  rxRequired: boolean;
  inStock: boolean;
  isAvailable: boolean;
  stockCount: number;
  warning: CartItemWarning;
}

export interface HydratedCart {
  userId: string;
  version: number;
  items: HydratedCartItem[];
  itemCount: number;
  uniqueCount: number;
  subtotal: number;
  discountTotal: number;
  vatPercentage: number;
  vatAmount: number;
  extraChargeLabel: string;
  extraChargeAmount: number;
  grandTotal: number;
  payableTotal: number;
  charges: CommerceChargesConfig;
  rxRequiredCount: number;
  hasStockIssues: boolean;
  updatedAt: string;
}
