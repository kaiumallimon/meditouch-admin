import { getDb } from "@/core/db/mongodb";
import {
  updateCommerceChargesSchema,
  type CommerceChargesConfig,
} from "./charges.schema";

const SETTINGS_COLLECTION = "platform_settings";
const CHARGES_DOC_ID = "commerce_charges";

interface CommerceChargesDoc {
  _id: string;
  deliveryInsideDhaka: number;
  deliveryOutsideDhaka: number;
  expressDeliveryFee: number;
  expressDeliveryEnabled: boolean;
  vatPercentage: number;
  extraChargeLabel: string;
  extraChargeAmount: number;
  updatedAt: Date;
}

const DEFAULT_CHARGES: Omit<CommerceChargesDoc, "_id" | "updatedAt"> = {
  deliveryInsideDhaka: 60,
  deliveryOutsideDhaka: 120,
  expressDeliveryFee: 150,
  expressDeliveryEnabled: true,
  vatPercentage: 0,
  extraChargeLabel: "",
  extraChargeAmount: 0,
};

export class ChargesSettingsService {
  async getCharges(): Promise<CommerceChargesConfig> {
    const db = await getDb();
    const doc = await db
      .collection<CommerceChargesDoc>(SETTINGS_COLLECTION)
      .findOne({ _id: CHARGES_DOC_ID });

    if (!doc) {
      return {
        ...DEFAULT_CHARGES,
        updatedAt: new Date(0).toISOString(),
      };
    }

    return {
      deliveryInsideDhaka: doc.deliveryInsideDhaka ?? DEFAULT_CHARGES.deliveryInsideDhaka,
      deliveryOutsideDhaka: doc.deliveryOutsideDhaka ?? DEFAULT_CHARGES.deliveryOutsideDhaka,
      expressDeliveryFee: doc.expressDeliveryFee ?? DEFAULT_CHARGES.expressDeliveryFee,
      expressDeliveryEnabled: doc.expressDeliveryEnabled ?? true,
      vatPercentage: doc.vatPercentage ?? 0,
      extraChargeLabel: doc.extraChargeLabel ?? "",
      extraChargeAmount: doc.extraChargeAmount ?? 0,
      updatedAt: (doc.updatedAt ?? new Date()).toISOString(),
    };
  }

  async updateCharges(rawInput: unknown): Promise<CommerceChargesConfig> {
    const input = updateCommerceChargesSchema.parse(rawInput);
    const db = await getDb();
    const now = new Date();

    await db
      .collection<CommerceChargesDoc>(SETTINGS_COLLECTION)
      .updateOne(
        { _id: CHARGES_DOC_ID },
        {
          $set: {
            ...input,
            updatedAt: now,
          },
        },
        { upsert: true }
      );

    return {
      ...input,
      updatedAt: now.toISOString(),
    };
  }
}
