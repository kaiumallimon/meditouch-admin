"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  RiBuilding2Line,
  RiCapsuleFill,
  RiCapsuleLine,
  RiCheckDoubleLine,
  RiEditLine,
  RiFileShield2Line,
  RiFilterOffLine,
  RiLayoutGridLine,
  RiListCheck2,
  RiPriceTag3Line,
  RiSaveLine,
  RiShieldCheckLine,
  RiStore2Line,
} from "@remixicon/react";
import {
  StatCards,
  type Stat,
} from "@/components/application/dashboard/stat-cards";
import { Accordion, AccordionItem } from "@/components/base/accordion/accordion";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Label } from "@/components/base/input/label";
import { Pagination } from "@/components/base/pagination/pagination";
import { SearchField } from "@/components/base/search-field/search-field";
import { Select, SelectItem } from "@/components/base/select/select";
import { DetailSheet } from "@/components/base/sheet/detail-sheet";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { Switch } from "@/components/base/switch/switch";
import { PillTab, PillTabList } from "@/components/base/tabs/pill-tab";
import { toast } from "@/components/base/toast/toast";
import { Breadcrumbs, PageHeader } from "@/components/layout/page-header";
import type {
  MedicineCardItem,
  MedicineDetailEntity,
  MedicineSortOption,
  MedicineUnitPrice,
  PaginatedMedicinesResult,
} from "@/modules/medicines/medicines.types";
import { cx } from "@/utils/cx";

interface MedicinesClientProps {
  initialData: PaginatedMedicinesResult;
  canWrite?: boolean;
}

function sanitizeMonographHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/\son\w+="[^"]*"/gi, "")
    .replace(/\son\w+='[^']*'/gi, "")
    .replace(/javascript:/gi, "");
}

interface ParsedFaqItem {
  id: string;
  question: string;
  answerHtml: string;
}

function splitMonographWithFaq(html: string): {
  contentHtml: string;
  faqItems: ParsedFaqItem[];
} {
  const sanitized = sanitizeMonographHtml(html);
  if (typeof window === "undefined" || !sanitized) {
    return { contentHtml: sanitized, faqItems: [] };
  }
  try {
    const doc = new DOMParser().parseFromString(sanitized, "text/html");
    const questionBlocks = Array.from(
      doc.querySelectorAll("[itemtype*='Question'], [itemprop='mainEntity']")
    );
    if (questionBlocks.length === 0) {
      return { contentHtml: sanitized, faqItems: [] };
    }

    const faqItems: ParsedFaqItem[] = [];
    questionBlocks.forEach((block, idx) => {
      const qEl =
        block.querySelector("[itemprop='name']") ?? block.querySelector("p");
      const aEl =
        block.querySelector("[itemprop='acceptedAnswer'] [itemprop='text']") ??
        block.querySelector("[itemprop='acceptedAnswer']");
      const rawQ = (qEl?.textContent ?? "").replace(/^\s*Q:\s*/i, "").trim();
      const rawA = (aEl?.innerHTML ?? "")
        .replace(/^\s*(<strong[^>]*>\s*A:\s*<\/strong>|A:\s*)/i, "")
        .trim();
      if (rawQ && rawA) {
        faqItems.push({ id: `faq-${idx}`, question: rawQ, answerHtml: rawA });
      }
    });

    if (faqItems.length === 0) {
      return { contentHtml: sanitized, faqItems: [] };
    }

    // Remove embedded FAQPage sections or standalone question blocks from main HTML
    const faqSections = Array.from(
      doc.querySelectorAll("[itemtype*='FAQPage']")
    );
    if (faqSections.length > 0) {
      faqSections.forEach((sec) => sec.remove());
    } else {
      questionBlocks.forEach((block) => block.remove());
    }

    return {
      contentHtml: doc.body.innerHTML.trim(),
      faqItems,
    };
  } catch {
    return { contentHtml: sanitized, faqItems: [] };
  }
}

function calcDiscountedPrice(
  price: number,
  discountType: string,
  discountValue: number
): number {
  if (!discountValue || discountValue <= 0) return price;
  if (discountType.toLowerCase().includes("percent")) {
    return Math.max(0, Number((price * (1 - discountValue / 100)).toFixed(2)));
  }
  return Math.max(0, Number((price - discountValue).toFixed(2)));
}

function formatDiscountLabel(
  discountType: string,
  discountValue: number
): string {
  if (discountType.toLowerCase().includes("percent")) {
    return `-${discountValue}%`;
  }
  return `-৳${discountValue.toLocaleString()}`;
}

function MedicineImage({
  src,
  alt,
  className,
  fit = "cover",
}: {
  src: string;
  alt: string;
  className?: string;
  fit?: "cover" | "contain";
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={cx(
          "flex flex-col items-center justify-center gap-1.5 bg-background-tertiary-default/60 text-text-tertiary",
          className
        )}
      >
        <RiCapsuleLine className="size-9 text-accent-500/70" aria-hidden />
        <span className="text-caption-2-regular">MediTouch Pharmacy</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={cx(fit === "contain" ? "object-contain" : "object-cover", className)}
    />
  );
}

export function MedicinesClient({
  initialData,
  canWrite = false,
}: MedicinesClientProps) {
  const [data, setData] = useState<PaginatedMedicinesResult>(initialData);
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // Query state
  const [page, setPage] = useState(initialData.page);
  const [limit, setLimit] = useState(initialData.limit);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [dosageForm, setDosageForm] = useState("all");
  const [manufacturer, setManufacturer] = useState("all");
  const [rx, setRx] = useState<"all" | "rx" | "otc">("all");
  const [stock, setStock] = useState<"all" | "in_stock" | "out_of_stock">("all");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState<MedicineSortOption>("featured");

  // Detail sheet state
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedPreview, setSelectedPreview] = useState<MedicineCardItem | null>(
    null
  );
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState<MedicineDetailEntity | null>(null);
  const [selectedUnitIdx, setSelectedUnitIdx] = useState(0);
  const [activeMonographTab, setActiveMonographTab] = useState<string>("");

  // Inventory, pricing & offer editor state
  const [editMode, setEditMode] = useState(false);
  const [editStockCount, setEditStockCount] = useState("0");
  const [editInStock, setEditInStock] = useState(true);
  const [editUnitPrice, setEditUnitPrice] = useState("0");
  const [editUnitPrices, setEditUnitPrices] = useState<MedicineUnitPrice[]>([]);
  const [editDiscountType, setEditDiscountType] = useState<"Percentage" | "Fixed">(
    "Percentage"
  );
  const [editDiscountValue, setEditDiscountValue] = useState("0");
  const [saving, setSaving] = useState(false);

  const syncEditForm = useCallback((med: MedicineCardItem) => {
    setEditStockCount(String(med.stockCount ?? 0));
    setEditInStock(med.inStock);
    setEditUnitPrice(String(med.unitPrice ?? 0));
    setEditUnitPrices(med.unitPrices.map((u) => ({ ...u })));
    setEditDiscountType(
      med.discountType.toLowerCase().includes("fixed") ? "Fixed" : "Percentage"
    );
    setEditDiscountValue(String(med.discountValue ?? 0));
  }, []);

  const didMountRef = useRef(false);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchMedicines = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        rx,
        stock,
        sort,
      });
      if (debouncedSearch) params.set("q", debouncedSearch);
      if (category !== "all") params.set("category", category);
      if (dosageForm !== "all") params.set("dosageForm", dosageForm);
      if (manufacturer !== "all") params.set("manufacturer", manufacturer);
      if (minPrice.trim()) params.set("minPrice", minPrice.trim());
      if (maxPrice.trim()) params.set("maxPrice", maxPrice.trim());

      const res = await fetch(`/api/v1/admin/medicines?${params.toString()}`);
      const json = (await res.json()) as {
        success: boolean;
        data?: PaginatedMedicinesResult;
        error?: { message: string };
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error?.message || "Failed to load medicines");
      }
      setData(json.data);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to fetch medicines"
      );
    } finally {
      setLoading(false);
    }
  }, [
    page,
    limit,
    debouncedSearch,
    category,
    dosageForm,
    manufacturer,
    rx,
    stock,
    minPrice,
    maxPrice,
    sort,
  ]);

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    void fetchMedicines();
  }, [fetchMedicines]);

  async function openMedicineDetail(item: MedicineCardItem) {
    setSelectedPreview(item);
    setDetailData(null);
    setSelectedUnitIdx(0);
    setActiveMonographTab("");
    setEditMode(false);
    syncEditForm(item);
    setSheetOpen(true);
    setDetailLoading(true);
    try {
      const res = await fetch(
        `/api/v1/admin/medicines/${encodeURIComponent(item.id || item.slug)}`
      );
      const json = (await res.json()) as {
        success: boolean;
        data?: MedicineDetailEntity;
        error?: { message: string };
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error?.message || "Failed to load medicine details");
      }
      setDetailData(json.data);
      const firstKey = Object.keys(json.data.monograph)[0] ?? "";
      setActiveMonographTab(firstKey);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load medicine details"
      );
    } finally {
      setDetailLoading(false);
    }
  }

  async function openBySlug(slug: string) {
    setDetailLoading(true);
    setSelectedUnitIdx(0);
    try {
      const res = await fetch(
        `/api/v1/admin/medicines/${encodeURIComponent(slug)}`
      );
      const json = (await res.json()) as {
        success: boolean;
        data?: MedicineDetailEntity;
        error?: { message: string };
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error?.message || "Alternative brand not found in catalog");
      }
      setSelectedPreview(json.data.medicine);
      setDetailData(json.data);
      setEditMode(false);
      syncEditForm(json.data.medicine);
      const firstKey = Object.keys(json.data.monograph)[0] ?? "";
      setActiveMonographTab(firstKey);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not load alternative brand"
      );
    } finally {
      setDetailLoading(false);
    }
  }

  function resetFilters() {
    setSearchInput("");
    setDebouncedSearch("");
    setCategory("all");
    setDosageForm("all");
    setManufacturer("all");
    setRx("all");
    setStock("all");
    setMinPrice("");
    setMaxPrice("");
    setSort("featured");
    setPage(1);
  }

  const hasActiveFilters = Boolean(
    debouncedSearch ||
      category !== "all" ||
      dosageForm !== "all" ||
      manufacturer !== "all" ||
      rx !== "all" ||
      stock !== "all" ||
      minPrice.trim() ||
      maxPrice.trim() ||
      sort !== "featured"
  );

  async function handleSaveInventoryAndPricing(e: React.FormEvent) {
    e.preventDefault();
    if (!activeMedicine) return;
    setSaving(true);
    try {
      const parsedStock = Math.max(0, Math.floor(Number(editStockCount) || 0));
      const parsedUnitPrice =
        editUnitPrices.length > 0
          ? Number(editUnitPrices[0].price) || 0
          : Math.max(0, Number(editUnitPrice) || 0);
      const parsedDiscount = Math.max(0, Number(editDiscountValue) || 0);

      const res = await fetch(
        `/api/v1/admin/medicines/${encodeURIComponent(activeMedicine.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            stockCount: parsedStock,
            inStock: parsedStock > 0 && editInStock,
            isAvailable: parsedStock > 0 && editInStock,
            unitPrice: parsedUnitPrice,
            unitPrices:
              editUnitPrices.length > 0 ? editUnitPrices : undefined,
            discountType: editDiscountType,
            discountValue: parsedDiscount,
            isDiscountable: parsedDiscount > 0,
          }),
        }
      );
      const json = (await res.json()) as {
        success: boolean;
        data?: MedicineCardItem;
        error?: { message: string };
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error?.message || "Failed to update medicine");
      }

      const updated = json.data;
      setSelectedPreview(updated);
      setDetailData((prev) =>
        prev ? { ...prev, medicine: updated } : prev
      );
      setData((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === updated.id ? updated : item
        ),
      }));
      syncEditForm(updated);
      setEditMode(false);
      toast.success("Inventory, pricing & offer updated!");
      void fetchMedicines();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update medicine"
      );
    } finally {
      setSaving(false);
    }
  }

  const statsCards: Stat[] = useMemo(
    () => [
      {
        icon: RiCapsuleFill,
        label: "Catalog Medicines",
        value: data.stats.totalMedicines.toLocaleString(),
        delta: "Active",
        deltaColor: "lime",
        tone: "purple",
        caption: "Verified pharmacy SKUs",
      },
      {
        icon: RiCheckDoubleLine,
        label: "In Stock",
        value: data.stats.inStockCount.toLocaleString(),
        delta: "Ready",
        deltaColor: "lime",
        tone: "emerald",
        caption: "Available for immediate dispatch",
      },
      {
        icon: RiShieldCheckLine,
        label: "OTC / Rx Split",
        value: `${data.stats.otcCount.toLocaleString()} / ${data.stats.rxCount.toLocaleString()}`,
        delta: "Compliance",
        deltaColor: "neutral",
        tone: "blue",
        caption: "Over-the-counter vs prescription",
      },
      {
        icon: RiBuilding2Line,
        label: "Manufacturers",
        value: data.stats.manufacturersCount.toLocaleString(),
        delta: `${data.stats.categoriesCount} Forms`,
        deltaColor: "neutral",
        tone: "orange",
        caption: "Pharmaceutical suppliers",
      },
    ],
    [data.stats]
  );

  const startIndex = data.total === 0 ? 0 : (data.page - 1) * data.limit + 1;
  const endIndex = Math.min(data.page * data.limit, data.total);

  const activeMedicine = detailData?.medicine ?? selectedPreview;
  const monographKeys = useMemo(
    () => (detailData ? Object.keys(detailData.monograph) : []),
    [detailData]
  );

  return (
    <div className="w-full space-y-6 pb-12">
      <PageHeader
        title="Medicine Storefront"
        subtitle="Browse pharmacy inventory, compare pack pricing, filter by dosage form or manufacturer, and inspect clinical monographs."
      />

      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Medicines" }]}
      />

      <StatCards variant="footer" stats={statsCards} />

      {/* Storefront Controls + Product Grid */}
      <div className="w-full rounded-3xl border border-separator-border bg-background-secondary-default p-4 sm:p-5 flex flex-col gap-4 shadow-xs">
        {/* Card Top Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <p className="text-caption-1-regular text-text-tertiary">
              Total Results
            </p>
            <p className="text-body-medium font-semibold text-text-primary">
              {data.total.toLocaleString()}{" "}
              {data.total === 1 ? "medicine" : "medicines"}
            </p>
          </div>

          <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
            <Select
              aria-label="Sort medicines"
              selectedKey={sort}
              onSelectionChange={(k) => {
                setSort((String(k) || "featured") as MedicineSortOption);
                setPage(1);
              }}
              size="md"
              triggerClassName="rounded-full h-9 px-3.5 min-w-[175px] justify-between"
            >
              <SelectItem id="featured">Sort: Featured</SelectItem>
              <SelectItem id="price_asc">Price: Low to High</SelectItem>
              <SelectItem id="price_desc">Price: High to Low</SelectItem>
              <SelectItem id="name_asc">Name: A to Z</SelectItem>
              <SelectItem id="name_desc">Name: Z to A</SelectItem>
              <SelectItem id="discount_desc">Highest Discount</SelectItem>
            </Select>

            <SearchField
              aria-label="Search medicines"
              placeholder="Search brand, generic, strength..."
              value={searchInput}
              onChange={setSearchInput}
              size="medium"
              isLoading={loading}
              className="w-full sm:w-64"
            />

            <PillTabList
              aria-label="View mode"
              className="rounded-full border border-separator-border bg-background-tertiary-default p-1"
            >
              <PillTab
                variant="blue"
                icon={RiLayoutGridLine}
                isSelected={viewMode === "grid"}
                onSelect={() => setViewMode("grid")}
                className="px-2.5"
              >
                <span className="sr-only">Grid view</span>
              </PillTab>
              <PillTab
                variant="blue"
                icon={RiListCheck2}
                isSelected={viewMode === "list"}
                onSelect={() => setViewMode("list")}
                className="px-2.5"
              >
                <span className="sr-only">List view</span>
              </PillTab>
            </PillTabList>
          </div>
        </div>

        {/* Secondary Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-3.5 border-t border-separator-border/70">
          <Select
            aria-label="Filter by dosage form"
            selectedKey={dosageForm}
            onSelectionChange={(k) => {
              setDosageForm(String(k) || "all");
              setPage(1);
            }}
            size="md"
            triggerClassName="rounded-full h-9 px-3.5 min-w-[170px] justify-between"
          >
            <SelectItem id="all">All Dosage Forms</SelectItem>
            {data.facets.dosageForms.map((f) => (
              <SelectItem key={f.label} id={f.label}>
                {f.label} ({f.count})
              </SelectItem>
            ))}
          </Select>

          <Select
            aria-label="Filter by manufacturer"
            selectedKey={manufacturer}
            onSelectionChange={(k) => {
              setManufacturer(String(k) || "all");
              setPage(1);
            }}
            size="md"
            triggerClassName="rounded-full h-9 px-3.5 min-w-[190px] max-w-[240px] justify-between"
          >
            <SelectItem id="all">All Manufacturers</SelectItem>
            {data.facets.manufacturers.map((m) => (
              <SelectItem key={m.label} id={m.label}>
                {m.label} ({m.count})
              </SelectItem>
            ))}
          </Select>

          <Select
            aria-label="Filter by prescription requirement"
            selectedKey={rx}
            onSelectionChange={(k) => {
              setRx((String(k) || "all") as "all" | "rx" | "otc");
              setPage(1);
            }}
            size="md"
            triggerClassName="rounded-full h-9 px-3.5 min-w-[145px] justify-between"
          >
            <SelectItem id="all">All Rx / OTC</SelectItem>
            <SelectItem id="otc">OTC Only</SelectItem>
            <SelectItem id="rx">Rx Required</SelectItem>
          </Select>

          <Select
            aria-label="Filter by stock status"
            selectedKey={stock}
            onSelectionChange={(k) => {
              setStock((String(k) || "all") as "all" | "in_stock" | "out_of_stock");
              setPage(1);
            }}
            size="md"
            triggerClassName="rounded-full h-9 px-3.5 min-w-[145px] justify-between"
          >
            <SelectItem id="all">All Stock</SelectItem>
            <SelectItem id="in_stock">In Stock</SelectItem>
            <SelectItem id="out_of_stock">Out of Stock</SelectItem>
          </Select>

          <div className="flex items-center gap-1.5 rounded-full border border-separator-border bg-background-primary-default px-3 h-9">
            <span className="text-caption-1-medium text-text-tertiary">৳</span>
            <input
              type="number"
              min={0}
              placeholder="Min"
              aria-label="Minimum price"
              value={minPrice}
              onChange={(e) => {
                setMinPrice(e.target.value);
                setPage(1);
              }}
              className="w-14 bg-transparent text-caption-1-regular text-text-primary outline-none placeholder:text-text-tertiary"
            />
            <span className="text-text-tertiary">–</span>
            <input
              type="number"
              min={0}
              placeholder="Max"
              aria-label="Maximum price"
              value={maxPrice}
              onChange={(e) => {
                setMaxPrice(e.target.value);
                setPage(1);
              }}
              className="w-14 bg-transparent text-caption-1-regular text-text-primary outline-none placeholder:text-text-tertiary"
            />
          </div>

          {hasActiveFilters && (
            <Button
              size="small"
              color="secondary"
              className="rounded-full"
              leadingIcon={RiFilterOffLine}
              onClick={resetFilters}
            >
              Reset
            </Button>
          )}
        </div>

        {/* Loading Skeleton */}
        {loading ? (
          <div
            className={cx(
              viewMode === "grid"
                ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
                : "flex flex-col gap-3"
            )}
          >
            {Array.from({ length: Math.min(limit, 8) }).map((_, i) => (
              <div
                key={i}
                className="rounded-2xl border border-separator-border bg-background-primary-default p-4 space-y-3"
              >
                <Skeleton className="h-40 w-full rounded-xl" />
                <Skeleton className="h-4 w-24 rounded-md" />
                <Skeleton className="h-5 w-3/4 rounded-md" />
                <Skeleton className="h-4 w-1/2 rounded-md" />
                <Skeleton className="h-6 w-20 rounded-md" />
              </div>
            ))}
          </div>
        ) : data.items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center gap-3">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-background-tertiary-default text-text-tertiary">
              <RiStore2Line className="size-7" aria-hidden />
            </div>
            <div>
              <p className="text-body-semibold text-text-primary">
                No medicines match your filters
              </p>
              <p className="text-caption-1-regular text-text-tertiary mt-1">
                Try clearing a filter or searching by generic name (e.g.
                Paracetamol, Esomeprazole).
              </p>
            </div>
            {hasActiveFilters && (
              <Button
                size="small"
                color="secondary"
                className="rounded-full"
                onClick={resetFilters}
              >
                Clear all filters
              </Button>
            )}
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {data.items.map((med) => {
              const discounted = calcDiscountedPrice(
                med.unitPrice,
                med.discountType,
                med.discountValue
              );
              const hasDiscount =
                med.discountValue > 0 && discounted < med.unitPrice;
              return (
                <article
                  key={med.id}
                  onClick={() => void openMedicineDetail(med)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      void openMedicineDetail(med);
                    }
                  }}
                  className="group flex flex-col justify-between rounded-2xl border border-separator-border bg-background-primary-default p-3.5 transition-all duration-200 hover:border-accent-500/50 hover:shadow-md cursor-pointer focus:outline-none focus:ring-2 focus:ring-accent-500/40"
                >
                  <div>
                    {/* Product Image */}
                    <div className="relative mb-3 flex h-44 w-full items-center justify-center overflow-hidden rounded-xl border border-transparent bg-transparent">
                      <MedicineImage
                        src={med.image}
                        alt={med.name}
                        className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                      />

                      {hasDiscount && (
                        <span className="absolute left-2.5 top-2.5 rounded-full bg-status-rose-background px-2.5 py-0.5 text-caption-2-semibold text-status-rose-text">
                          {formatDiscountLabel(med.discountType, med.discountValue)}
                        </span>
                      )}

                      <span className="absolute right-2.5 top-2.5">
                        <Chip
                          color={med.rxRequired ? "orange" : "lime"}
                          variant="caption"
                        >
                          {med.rxRequired ? "Rx" : "OTC"}
                        </Chip>
                      </span>
                    </div>

                    {/* Category & Stock */}
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="truncate text-caption-2-medium text-accent-500 uppercase tracking-wide">
                        {med.dosageForm || med.categoryName || "Medicine"}
                      </span>
                      <span
                        className={cx(
                          "inline-flex items-center gap-1 text-caption-2-medium shrink-0",
                          !med.inStock
                            ? "text-status-rose-text"
                            : med.stockCount <= 10
                              ? "text-status-orange-text"
                              : "text-status-lime-text"
                        )}
                      >
                        <span
                          className={cx(
                            "size-1.5 rounded-full",
                            !med.inStock
                              ? "bg-rose-500"
                              : med.stockCount <= 10
                                ? "bg-amber-500"
                                : "bg-emerald-500"
                          )}
                        />
                        {!med.inStock
                          ? "Out"
                          : med.stockCount <= 10
                            ? `Low (${med.stockCount})`
                            : `In stock (${med.stockCount})`}
                      </span>
                    </div>

                    {/* Title & Generic */}
                    <h3 className="line-clamp-1 text-body-semibold text-text-primary group-hover:text-accent-500 transition-colors">
                      {med.name}
                    </h3>
                    <p className="line-clamp-1 text-caption-1-medium text-text-secondary mt-0.5">
                      {med.genericName || "Generic unavailable"}
                    </p>
                    <p className="line-clamp-1 text-caption-2-regular text-text-tertiary mt-1">
                      {med.manufacturer || "Unknown manufacturer"}
                    </p>
                  </div>

                  {/* Price & Pack Footer */}
                  <div className="mt-3 pt-3 border-t border-separator-border/70 flex items-end justify-between gap-2">
                    <div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-title-3-semibold text-text-primary">
                          ৳{discounted.toLocaleString()}
                        </span>
                        {hasDiscount && (
                          <span className="text-caption-1-regular text-text-tertiary line-through">
                            ৳{med.unitPrice.toLocaleString()}
                          </span>
                        )}
                      </div>
                      <p className="text-caption-2-regular text-text-tertiary">
                        {med.packSize}
                        {med.unitPrices.length > 1
                          ? ` • +${med.unitPrices.length - 1} pack${med.unitPrices.length > 2 ? "s" : ""}`
                          : ""}
                      </p>
                    </div>

                    <span className="rounded-full bg-accent-500/10 px-2.5 py-1 text-caption-2-semibold text-accent-500 group-hover:bg-accent-500 group-hover:text-white transition-colors">
                      Inspect
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {data.items.map((med) => {
              const discounted = calcDiscountedPrice(
                med.unitPrice,
                med.discountType,
                med.discountValue
              );
              const hasDiscount =
                med.discountValue > 0 && discounted < med.unitPrice;
              return (
                <article
                  key={med.id}
                  onClick={() => void openMedicineDetail(med)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      void openMedicineDetail(med);
                    }
                  }}
                  className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-separator-border bg-background-primary-default p-3.5 transition-all hover:border-accent-500/50 hover:shadow-sm cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-transparent bg-transparent">
                      <MedicineImage
                        src={med.image}
                        alt={med.name}
                        className="h-full w-full"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="truncate text-body-semibold text-text-primary group-hover:text-accent-500">
                          {med.name}
                        </h3>
                        <Chip
                          color={med.rxRequired ? "orange" : "lime"}
                          variant="caption"
                        >
                          {med.rxRequired ? "Rx" : "OTC"}
                        </Chip>
                        {hasDiscount && (
                          <Chip color="rose" variant="caption">
                            {formatDiscountLabel(
                              med.discountType,
                              med.discountValue
                            )}
                          </Chip>
                        )}
                      </div>
                      <p className="truncate text-caption-1-medium text-text-secondary">
                        {med.genericName}
                      </p>
                      <p className="truncate text-caption-2-regular text-text-tertiary">
                        {med.dosageForm} • {med.manufacturer} • {med.packSize}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                    <div className="text-right">
                      <div className="flex items-baseline justify-end gap-1.5">
                        <span className="text-body-semibold text-text-primary">
                          ৳{discounted.toLocaleString()}
                        </span>
                        {hasDiscount && (
                          <span className="text-caption-2-regular text-text-tertiary line-through">
                            ৳{med.unitPrice.toLocaleString()}
                          </span>
                        )}
                      </div>
                      <span
                        className={cx(
                          "text-caption-2-medium",
                          med.inStock
                            ? "text-status-lime-text"
                            : "text-status-rose-text"
                        )}
                      >
                        {med.inStock ? "In stock" : "Out of stock"}
                      </span>
                    </div>
                    <Button size="small" color="secondary" className="rounded-full">
                      Details
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Pagination & Per-page Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-separator-border pt-4">
          <div className="flex items-center gap-3">
            <span className="text-caption-1-regular text-text-secondary">
              Showing{" "}
              <span className="font-medium text-text-primary">
                {startIndex.toLocaleString()}
              </span>{" "}
              to{" "}
              <span className="font-medium text-text-primary">
                {endIndex.toLocaleString()}
              </span>{" "}
              of{" "}
              <span className="font-medium text-text-primary">
                {data.total.toLocaleString()}
              </span>
            </span>

            <Select
              aria-label="Items per page"
              selectedKey={String(limit)}
              onSelectionChange={(k) => {
                setLimit(Number(k) || 12);
                setPage(1);
              }}
              size="sm"
              triggerClassName="rounded-full px-3 min-w-[95px] justify-between"
            >
              <SelectItem id="12">12 / page</SelectItem>
              <SelectItem id="24">24 / page</SelectItem>
              <SelectItem id="36">36 / page</SelectItem>
            </Select>
          </div>

          <div className="w-full sm:w-auto">
            <Pagination
              page={data.page}
              totalPages={data.totalPages}
              onChange={(nextPage) => {
                setPage(nextPage);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          </div>
        </div>
      </div>

      {/* Product & Clinical Monograph Detail Sheet */}
      <DetailSheet
        isOpen={sheetOpen}
        onOpenChange={setSheetOpen}
        title={activeMedicine?.name ?? "Medicine Details"}
        subtitle={
          activeMedicine
            ? `${activeMedicine.genericName} • ${activeMedicine.manufacturer}`
            : undefined
        }
        className="md:w-[640px] md:max-w-[92vw]"
      >
        {activeMedicine && (
          <div className="space-y-5">
            {/* Hero Summary */}
            <div className="flex flex-col gap-4 rounded-2xl border border-separator-border bg-background-primary-default p-4">
              <div className="flex w-full items-center justify-center overflow-hidden rounded-2xl border border-transparent bg-transparent">
                <MedicineImage
                  src={activeMedicine.image}
                  alt={activeMedicine.name}
                  fit="contain"
                  className="w-full h-auto max-h-[420px]"
                />
              </div>

              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Chip color="purple" variant="caption">
                    {activeMedicine.dosageForm || activeMedicine.categoryName}
                  </Chip>
                  <Chip
                    color={activeMedicine.rxRequired ? "orange" : "lime"}
                    variant="caption"
                  >
                    {activeMedicine.rxRequired ? "Rx Required" : "OTC"}
                  </Chip>
                  <Chip
                    color={activeMedicine.inStock ? "lime" : "rose"}
                    variant="caption"
                  >
                    {activeMedicine.inStock
                      ? `In Stock (${activeMedicine.stockCount})`
                      : "Out of Stock"}
                  </Chip>
                </div>

                <div>
                  <p className="text-caption-1-medium text-text-secondary">
                    Generic: {activeMedicine.genericName || "—"}
                  </p>
                  <p className="text-caption-1-regular text-text-tertiary">
                    Manufacturer: {activeMedicine.manufacturer || "—"}
                  </p>
                  {activeMedicine.strength && (
                    <p className="text-caption-1-regular text-text-tertiary">
                      Strength: {activeMedicine.strength}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Pack / Unit Pricing, Inventory & Offers */}
            <div className="rounded-2xl border border-separator-border bg-background-primary-default p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-caption-1-semibold text-text-primary">
                  <RiPriceTag3Line className="size-4 text-accent-500" />
                  Inventory, Pricing &amp; Offer
                </span>
                <div className="flex items-center gap-2">
                  {activeMedicine.discountValue > 0 && (
                    <Chip color="rose" variant="caption">
                      Save{" "}
                      {activeMedicine.discountType
                        .toLowerCase()
                        .includes("percent")
                        ? `${activeMedicine.discountValue}%`
                        : `৳${activeMedicine.discountValue.toLocaleString()}`}
                    </Chip>
                  )}
                  {canWrite && (
                    <Button
                      size="small"
                      variant="secondary"
                      className="rounded-full"
                      leadingIcon={RiEditLine}
                      onClick={() => {
                        syncEditForm(activeMedicine);
                        setEditMode((v) => !v);
                      }}
                    >
                      {editMode ? "Cancel" : "Manage"}
                    </Button>
                  )}
                </div>
              </div>

              {!editMode ? (
                activeMedicine.unitPrices.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {activeMedicine.unitPrices.map((up, idx) => {
                      const active = idx === selectedUnitIdx;
                      const finalPrice = calcDiscountedPrice(
                        up.price,
                        activeMedicine.discountType,
                        activeMedicine.discountValue
                      );
                      return (
                        <button
                          key={`${up.unit}-${idx}`}
                          type="button"
                          onClick={() => setSelectedUnitIdx(idx)}
                          className={cx(
                            "rounded-xl border px-3 py-2 text-left transition-colors",
                            active
                              ? "border-accent-500 bg-accent-500/10 text-text-primary"
                              : "border-separator-border bg-background-primary-default text-text-secondary hover:border-accent-500/40"
                          )}
                        >
                          <div className="text-caption-1-semibold">
                            {up.unit}
                          </div>
                          <div className="flex items-baseline gap-1.5 mt-0.5">
                            <span className="text-body-semibold text-accent-500">
                              ৳{finalPrice.toLocaleString()}
                            </span>
                            {finalPrice < up.price && (
                              <span className="text-caption-2-regular text-text-tertiary line-through">
                                ৳{up.price.toLocaleString()}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex items-baseline gap-2">
                    <span className="text-title-3-semibold text-accent-500">
                      ৳
                      {calcDiscountedPrice(
                        activeMedicine.unitPrice,
                        activeMedicine.discountType,
                        activeMedicine.discountValue
                      ).toLocaleString()}
                    </span>
                    <span className="text-caption-1-regular text-text-tertiary">
                      per {activeMedicine.packSize}
                    </span>
                  </div>
                )
              ) : (
                <form
                  onSubmit={handleSaveInventoryAndPricing}
                  className="space-y-4 pt-2 border-t border-separator-border/70"
                >
                  {/* Inventory Row */}
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label>Stock Count</Label>
                      <div className="flex flex-wrap items-center gap-2">
                        <Input
                          type="number"
                          value={editStockCount}
                          onChange={(val) => {
                            setEditStockCount(val);
                            setEditInStock(Number(val) > 0);
                          }}
                          fieldClassName="dark:bg-neutral-900/90 dark:border dark:border-neutral-700"
                          className="min-w-0 flex-1"
                        />
                        <Button
                          type="button"
                          size="small"
                          variant="secondary"
                          className="shrink-0"
                          onClick={() => {
                            const next =
                              (Number(editStockCount) || 0) + 10;
                            setEditStockCount(String(next));
                            setEditInStock(next > 0);
                          }}
                        >
                          +10
                        </Button>
                        <Button
                          type="button"
                          size="small"
                          variant="secondary"
                          className="shrink-0"
                          onClick={() => {
                            const next =
                              (Number(editStockCount) || 0) + 50;
                            setEditStockCount(String(next));
                            setEditInStock(next > 0);
                          }}
                        >
                          +50
                        </Button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-separator-border px-3 py-2.5">
                      <span className="text-caption-1-medium text-text-primary">
                        Available for Sale
                      </span>
                      <Switch
                        isSelected={editInStock}
                        onChange={(checked) => setEditInStock(checked)}
                      />
                    </div>
                  </div>

                  {/* Pack / Unit Prices */}
                  <div className="space-y-2">
                    <Label>Pack &amp; Unit Prices (৳)</Label>
                    {editUnitPrices.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {editUnitPrices.map((up, idx) => (
                          <div
                            key={`${up.unit}-${idx}`}
                            className="rounded-xl border border-separator-border p-2.5 space-y-1"
                          >
                            <span className="text-caption-2-medium text-text-secondary">
                              {up.unit}
                            </span>
                            <Input
                              type="number"
                              value={String(up.price)}
                              fieldClassName="dark:bg-neutral-900/90 dark:border dark:border-neutral-700"
                              onChange={(val) => {
                                const price = Math.max(0, Number(val) || 0);
                                setEditUnitPrices((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, price } : item
                                  )
                                );
                                if (idx === 0) {
                                  setEditUnitPrice(String(price));
                                }
                              }}
                            />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <Input
                        type="number"
                        value={editUnitPrice}
                        fieldClassName="dark:bg-neutral-900/90 dark:border dark:border-neutral-700"
                        onChange={(val) => setEditUnitPrice(val)}
                      />
                    )}
                  </div>

                  {/* Offer / Discount */}
                  <div className="space-y-2">
                    <Label>Offer / Discount</Label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <Select
                        aria-label="Discount type"
                        selectedKey={editDiscountType}
                        onSelectionChange={(k) =>
                          setEditDiscountType(
                            String(k) === "Fixed" ? "Fixed" : "Percentage"
                          )
                        }
                        size="md"
                        triggerClassName="rounded-xl h-9 px-3 justify-between dark:bg-neutral-900/90 dark:border-neutral-700"
                      >
                        <SelectItem id="Percentage">Percentage (%)</SelectItem>
                        <SelectItem id="Fixed">Fixed Amount (৳)</SelectItem>
                      </Select>

                      <Input
                        type="number"
                        value={editDiscountValue}
                        fieldClassName="dark:bg-neutral-900/90 dark:border dark:border-neutral-700"
                        onChange={(val) => setEditDiscountValue(val)}
                        placeholder="0"
                      />
                    </div>

                    {editDiscountType === "Percentage" && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[0, 5, 10, 15, 20].map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => setEditDiscountValue(String(pct))}
                            className={cx(
                              "rounded-full border px-2.5 py-0.5 text-caption-2-medium transition-colors",
                              Number(editDiscountValue) === pct
                                ? "border-accent-500 bg-accent-500 text-white"
                                : "border-separator-border text-text-secondary hover:text-text-primary"
                            )}
                          >
                            {pct === 0 ? "No offer" : `${pct}% off`}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Live Preview */}
                    {(() => {
                      const base =
                        editUnitPrices[0]?.price ??
                        (Number(editUnitPrice) || 0);
                      const finalPreview = calcDiscountedPrice(
                        base,
                        editDiscountType,
                        Number(editDiscountValue) || 0
                      );
                      return (
                        <p className="text-caption-1-regular text-text-secondary">
                          Base price preview:{" "}
                          <span className="font-semibold text-accent-500">
                            ৳{finalPreview.toLocaleString()}
                          </span>
                          {finalPreview < base && (
                            <span className="ml-1.5 text-text-tertiary line-through">
                              ৳{base.toLocaleString()}
                            </span>
                          )}
                        </p>
                      );
                    })()}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      size="small"
                      variant="secondary"
                      onClick={() => setEditMode(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      size="small"
                      variant="primary"
                      leadingIcon={RiSaveLine}
                      disabled={saving}
                    >
                      {saving ? "Saving..." : "Save Changes"}
                    </Button>
                  </div>
                </form>
              )}
            </div>

            {/* Clinical Monograph */}
            <div className="rounded-2xl border border-separator-border bg-background-primary-default p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-caption-1-semibold text-text-primary">
                <RiFileShield2Line className="size-4 text-accent-500" />
                Clinical Monograph
              </div>

              {detailLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-8 w-full rounded-lg" />
                  <Skeleton className="h-24 w-full rounded-lg" />
                </div>
              ) : monographKeys.length === 0 ? (
                <p className="text-caption-1-regular text-text-tertiary">
                  {activeMedicine.description ||
                    "No detailed monograph recorded for this medicine."}
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap gap-1.5">
                    {monographKeys.map((key) => {
                      const active = activeMonographTab === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setActiveMonographTab(key)}
                          className={cx(
                            "rounded-full px-3 py-1 text-caption-2-medium transition-colors border",
                            active
                              ? "bg-accent-500 text-white border-accent-500"
                              : "bg-background-primary-default text-text-secondary border-separator-border hover:text-text-primary"
                          )}
                        >
                          {key}
                        </button>
                      );
                    })}
                  </div>

                  {activeMonographTab &&
                    detailData?.monograph[activeMonographTab] &&
                    (() => {
                      const { contentHtml, faqItems } = splitMonographWithFaq(
                        detailData.monograph[activeMonographTab]
                      );
                      return (
                        <div className="space-y-4">
                          {contentHtml && (
                            <div
                              className="prose prose-sm max-w-none text-caption-1-regular text-text-secondary leading-relaxed [&_h2]:text-body-semibold [&_h2]:text-text-primary [&_h2]:mt-3 [&_h2]:mb-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_p]:mb-2 [&_strong]:text-text-primary"
                              dangerouslySetInnerHTML={{ __html: contentHtml }}
                            />
                          )}

                          {faqItems.length > 0 && (
                            <div className="space-y-2.5">
                              {contentHtml && (
                                <h3 className="text-body-semibold text-text-primary pt-1">
                                  Frequently Asked Questions
                                </h3>
                              )}
                              <Accordion
                                variant="contained"
                                indicator="plus"
                                defaultExpandedKeys={[faqItems[0].id]}
                                className="w-full"
                              >
                                {faqItems.map((faq) => (
                                  <AccordionItem
                                    key={faq.id}
                                    id={faq.id}
                                    title={faq.question}
                                  >
                                    <div
                                      className="prose prose-sm max-w-none text-caption-1-regular text-text-secondary leading-relaxed [&_strong]:text-text-primary"
                                      dangerouslySetInnerHTML={{
                                        __html: faq.answerHtml,
                                      }}
                                    />
                                  </AccordionItem>
                                ))}
                              </Accordion>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                </>
              )}
            </div>

            {/* Alternative Brands */}
            {detailData && detailData.alternativeBrands.length > 0 && (
              <div className="rounded-2xl border border-separator-border bg-background-primary-default p-4 space-y-3">
                <p className="text-caption-1-semibold text-text-primary">
                  Alternative Brands ({detailData.alternativeBrands.length})
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {detailData.alternativeBrands.map((alt) => {
                    const basePrice = alt.unitPrices[0]?.price ?? 0;
                    const finalPrice = calcDiscountedPrice(
                      basePrice,
                      alt.discountType,
                      alt.discountValue
                    );
                    return (
                      <button
                        key={`${alt.slug}-${alt.id}`}
                        type="button"
                        onClick={() => void openBySlug(alt.slug)}
                        className="flex items-center justify-between gap-2 rounded-xl border border-separator-border bg-background-primary-default p-2.5 text-left hover:border-accent-500/50 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-caption-1-semibold text-text-primary">
                            {alt.medicineName} {alt.strength}
                          </p>
                          <p className="truncate text-caption-2-regular text-text-tertiary">
                            {alt.manufacturerName}
                          </p>
                        </div>
                        <span className="shrink-0 text-caption-1-semibold text-accent-500">
                          ৳{finalPrice.toLocaleString()}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </DetailSheet>
    </div>
  );
}
