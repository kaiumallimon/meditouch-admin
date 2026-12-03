export interface MedicineUnitPrice {
  id: number | string | null;
  unit: string;
  unitSize: number;
  price: number;
}

export interface MedicineCardItem {
  id: string;
  slug: string;
  name: string;
  medicineName: string;
  genericName: string;
  strength: string;
  dosageForm: string;
  category: string;
  categoryName: string;
  manufacturer: string;
  unitPrice: number;
  packSize: string;
  unitPrices: MedicineUnitPrice[];
  discountType: string;
  discountValue: number;
  isDiscountable: boolean;
  isAvailable: boolean;
  rxRequired: boolean;
  image: string;
  description: string;
  inStock: boolean;
  stockCount: number;
  isActive: boolean;
}

export interface MedicineAlternativeBrand {
  id: number | string;
  medicineName: string;
  categoryName: string;
  genericName: string;
  strength: string;
  manufacturerName: string;
  slug: string;
  discountType: string;
  discountValue: number;
  isAvailable: boolean;
  rxRequired: boolean;
  image: string;
  unitPrices: MedicineUnitPrice[];
}

export interface MedicineDetailEntity {
  medicine: MedicineCardItem;
  monograph: Record<string, string>;
  alternativeBrands: MedicineAlternativeBrand[];
}

export type MedicineSortOption =
  | "featured"
  | "name_asc"
  | "name_desc"
  | "price_asc"
  | "price_desc"
  | "discount_desc";

export interface MedicineFacetOption {
  label: string;
  count: number;
}

export interface MedicinesStats {
  totalMedicines: number;
  inStockCount: number;
  rxCount: number;
  otcCount: number;
  categoriesCount: number;
  manufacturersCount: number;
}

export interface PaginatedMedicinesResult {
  items: MedicineCardItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  facets: {
    categories: MedicineFacetOption[];
    dosageForms: MedicineFacetOption[];
    manufacturers: MedicineFacetOption[];
  };
  stats: MedicinesStats;
}
