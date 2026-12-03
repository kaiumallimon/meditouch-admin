import { ObjectId, type Document, type Filter, type Sort } from "mongodb";
import { getDb } from "@/core/db/mongodb";
import type { MedicinesQueryInput } from "./medicines.schema";
import type {
  MedicineAlternativeBrand,
  MedicineCardItem,
  MedicineDetailEntity,
  MedicineFacetOption,
  MedicineSortOption,
  MedicineUnitPrice,
  PaginatedMedicinesResult,
} from "./medicines.types";

const MEDICINES_COLLECTION = "medicines";
const MEDICINE_DETAILS_COLLECTION = "medicine_details";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function mapUnitPrices(raw: unknown): MedicineUnitPrice[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => {
      const item = entry as Record<string, unknown>;
      return {
        id:
          typeof item.id === "number" || typeof item.id === "string"
            ? item.id
            : null,
        unit: typeof item.unit === "string" ? item.unit : "Unit",
        unitSize: typeof item.unit_size === "number" ? item.unit_size : 1,
        price: typeof item.price === "number" ? item.price : 0,
      };
    })
    .filter((u) => u.price >= 0);
}

function mapMedicineDoc(doc: Document): MedicineCardItem {
  const unitPrices = mapUnitPrices(doc.unit_prices);
  const fallbackPrice = unitPrices[0]?.price ?? 0;
  return {
    id: String(doc._id),
    slug: String(doc.slug ?? ""),
    name: String(doc.name ?? doc.medicine_name ?? "Unnamed Medicine"),
    medicineName: String(doc.medicine_name ?? doc.name ?? ""),
    genericName: String(doc.generic_name ?? ""),
    strength: String(doc.strength ?? ""),
    dosageForm: String(doc.dosage_form ?? doc.category_name ?? ""),
    category: String(doc.category ?? ""),
    categoryName: String(doc.category_name ?? doc.dosage_form ?? ""),
    manufacturer: String(doc.manufacturer_name ?? doc.manufacturer ?? ""),
    unitPrice:
      typeof doc.unit_price === "number" ? doc.unit_price : fallbackPrice,
    packSize: String(doc.pack_size ?? unitPrices[0]?.unit ?? "Standard"),
    unitPrices,
    discountType: String(doc.discount_type ?? "Percentage"),
    discountValue:
      typeof doc.discount_value === "number" ? doc.discount_value : 0,
    isDiscountable: Boolean(doc.is_discountable),
    isAvailable: doc.is_available !== false,
    rxRequired: Boolean(doc.rx_required ?? doc.requires_prescription),
    image: String(doc.medicine_image ?? ""),
    description: String(doc.description ?? ""),
    inStock: doc.in_stock !== false,
    stockCount: typeof doc.stock_count === "number" ? doc.stock_count : 0,
    isActive: doc.is_active !== false,
  };
}

function buildSort(sort: MedicineSortOption): Sort {
  switch (sort) {
    case "name_asc":
      return { name: 1, _id: 1 };
    case "name_desc":
      return { name: -1, _id: -1 };
    case "price_asc":
      return { unit_price: 1, name: 1 };
    case "price_desc":
      return { unit_price: -1, name: 1 };
    case "discount_desc":
      return { discount_value: -1, unit_price: 1 };
    case "featured":
    default:
      return { in_stock: -1, discount_value: -1, name: 1 };
  }
}

export class MedicinesRepository {
  async findPaginated(
    query: MedicinesQueryInput
  ): Promise<PaginatedMedicinesResult> {
    const db = await getDb();
    const col = db.collection(MEDICINES_COLLECTION);

    const filter: Filter<Document> = { is_active: { $ne: false } };

    if (query.q && query.q.trim()) {
      const rx = new RegExp(escapeRegex(query.q.trim()), "i");
      filter.$or = [
        { name: rx },
        { medicine_name: rx },
        { generic_name: rx },
        { manufacturer_name: rx },
        { category_name: rx },
        { dosage_form: rx },
        { strength: rx },
      ];
    }

    if (query.category && query.category !== "all") {
      filter.category_name = query.category;
    }

    if (query.dosageForm && query.dosageForm !== "all") {
      filter.dosage_form = query.dosageForm;
    }

    if (query.manufacturer && query.manufacturer !== "all") {
      filter.manufacturer_name = query.manufacturer;
    }

    if (query.rx === "rx") {
      filter.rx_required = true;
    } else if (query.rx === "otc") {
      filter.rx_required = { $ne: true };
    }

    if (query.stock === "in_stock") {
      filter.in_stock = true;
    } else if (query.stock === "out_of_stock") {
      filter.in_stock = false;
    }

    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      const priceRange: Record<string, number> = {};
      if (query.minPrice !== undefined) priceRange.$gte = query.minPrice;
      if (query.maxPrice !== undefined) priceRange.$lte = query.maxPrice;
      filter.unit_price = priceRange;
    }

    const skip = (query.page - 1) * query.limit;
    const sortSpec = buildSort(query.sort);

    const [docs, total, facetAgg] = await Promise.all([
      col.find(filter).sort(sortSpec).skip(skip).limit(query.limit).toArray(),
      col.countDocuments(filter),
      col
        .aggregate([
          { $match: { is_active: { $ne: false } } },
          {
            $facet: {
              summary: [
                {
                  $group: {
                    _id: null,
                    totalMedicines: { $sum: 1 },
                    inStockCount: {
                      $sum: { $cond: [{ $ne: ["$in_stock", false] }, 1, 0] },
                    },
                    rxCount: {
                      $sum: { $cond: [{ $eq: ["$rx_required", true] }, 1, 0] },
                    },
                    otcCount: {
                      $sum: { $cond: [{ $ne: ["$rx_required", true] }, 1, 0] },
                    },
                  },
                },
              ],
              categories: [
                { $match: { category_name: { $nin: [null, "", "."] } } },
                { $group: { _id: "$category_name", count: { $sum: 1 } } },
                { $sort: { count: -1, _id: 1 } },
              ],
              dosageForms: [
                { $match: { dosage_form: { $nin: [null, "", "."] } } },
                { $group: { _id: "$dosage_form", count: { $sum: 1 } } },
                { $sort: { count: -1, _id: 1 } },
              ],
              manufacturers: [
                { $match: { manufacturer_name: { $nin: [null, "", "."] } } },
                { $group: { _id: "$manufacturer_name", count: { $sum: 1 } } },
                { $sort: { count: -1, _id: 1 } },
              ],
            },
          },
        ])
        .toArray(),
    ]);

    const agg = facetAgg[0] ?? {};
    const summary = (agg.summary?.[0] as Record<string, number> | undefined) ?? {};
    const mapFacet = (arr: unknown): MedicineFacetOption[] =>
      Array.isArray(arr)
        ? arr
            .filter(
              (x): x is { _id: string; count: number } =>
                Boolean(x && typeof x._id === "string" && x._id.trim())
            )
            .map((x) => ({ label: x._id, count: x.count }))
        : [];

    const categories = mapFacet(agg.categories);
    const dosageForms = mapFacet(agg.dosageForms);
    const manufacturers = mapFacet(agg.manufacturers);

    const totalPages = Math.max(1, Math.ceil(total / query.limit));

    return {
      items: docs.map(mapMedicineDoc),
      total,
      page: query.page,
      limit: query.limit,
      totalPages,
      facets: {
        categories: categories.slice(0, 18),
        dosageForms: dosageForms.slice(0, 40),
        manufacturers: manufacturers.slice(0, 60),
      },
      stats: {
        totalMedicines: summary.totalMedicines ?? 0,
        inStockCount: summary.inStockCount ?? 0,
        rxCount: summary.rxCount ?? 0,
        otcCount: summary.otcCount ?? 0,
        categoriesCount: categories.length,
        manufacturersCount: manufacturers.length,
      },
    };
  }

  async findDetailByIdOrSlug(
    idOrSlug: string
  ): Promise<MedicineDetailEntity | null> {
    const db = await getDb();
    const medCol = db.collection(MEDICINES_COLLECTION);
    const detCol = db.collection(MEDICINE_DETAILS_COLLECTION);

    const orFilters: Filter<Document>[] = [{ slug: idOrSlug }, { id: idOrSlug }];
    if (ObjectId.isValid(idOrSlug)) {
      orFilters.unshift({ _id: new ObjectId(idOrSlug) });
    }

    const medDoc = await medCol.findOne({ $or: orFilters });
    if (!medDoc) return null;

    const medicine = mapMedicineDoc(medDoc);
    const detailDoc = medicine.slug
      ? await detCol.findOne({ slug: medicine.slug })
      : null;

    const monograph: Record<string, string> = {};
    if (
      detailDoc?.medicine_details &&
      typeof detailDoc.medicine_details === "object"
    ) {
      for (const [key, val] of Object.entries(
        detailDoc.medicine_details as Record<string, unknown>
      )) {
        if (
          key === "Meta Title" ||
          key === "Meta Description" ||
          typeof val !== "string" ||
          !val.trim()
        ) {
          continue;
        }
        monograph[key] = val;
      }
    }

    const alternativeBrands: MedicineAlternativeBrand[] = Array.isArray(
      detailDoc?.alternative_brands
    )
      ? (detailDoc.alternative_brands as Record<string, unknown>[])
          .slice(0, 12)
          .map((alt) => ({
            id:
              typeof alt.id === "number" || typeof alt.id === "string"
                ? alt.id
                : String(alt.slug ?? ""),
            medicineName: String(alt.medicine_name ?? ""),
            categoryName: String(alt.category_name ?? ""),
            genericName: String(alt.generic_name ?? ""),
            strength: String(alt.strength ?? ""),
            manufacturerName: String(alt.manufacturer_name ?? ""),
            slug: String(alt.slug ?? ""),
            discountType: String(alt.discount_type ?? "Percentage"),
            discountValue:
              typeof alt.discount_value === "number" ? alt.discount_value : 0,
            isAvailable: alt.is_available !== false,
            rxRequired: Boolean(alt.rx_required),
            image: String(alt.medicine_image ?? ""),
            unitPrices: mapUnitPrices(alt.unit_prices),
          }))
      : [];

    return {
      medicine,
      monograph,
      alternativeBrands,
    };
  }

  async updateInventoryAndPricing(
    idOrSlug: string,
    payload: {
      stockCount: number;
      inStock: boolean;
      isAvailable: boolean;
      unitPrice: number;
      packSize?: string;
      unitPrices?: MedicineUnitPrice[];
      discountType: "Percentage" | "Fixed";
      discountValue: number;
      isDiscountable: boolean;
      rxRequired?: boolean;
    }
  ): Promise<MedicineCardItem | null> {
    const db = await getDb();
    const medCol = db.collection(MEDICINES_COLLECTION);

    const orFilters: Filter<Document>[] = [{ slug: idOrSlug }, { id: idOrSlug }];
    if (ObjectId.isValid(idOrSlug)) {
      orFilters.unshift({ _id: new ObjectId(idOrSlug) });
    }

    const $set: Record<string, unknown> = {
      stock_count: payload.stockCount,
      in_stock: payload.inStock,
      is_available: payload.isAvailable,
      unit_price: payload.unitPrice,
      discount_type: payload.discountType,
      discount_value: payload.discountValue,
      is_discountable: payload.isDiscountable,
      updated_at: new Date().toISOString(),
    };

    if (payload.packSize) {
      $set.pack_size = payload.packSize;
    }
    if (payload.unitPrices) {
      $set.unit_prices = payload.unitPrices.map((u) => ({
        id: u.id,
        unit: u.unit,
        unit_size: u.unitSize,
        price: u.price,
      }));
    }
    if (payload.rxRequired !== undefined) {
      $set.rx_required = payload.rxRequired;
      $set.requires_prescription = payload.rxRequired;
    }

    const res = await medCol.findOneAndUpdate(
      { $or: orFilters },
      { $set },
      { returnDocument: "after" }
    );

    if (!res) return null;
    return mapMedicineDoc(res);
  }
}
