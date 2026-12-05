"use client";

import { useMemo, useState } from "react";
import {
  RiCheckboxCircleLine,
  RiCoinsFill,
  RiEyeLine,
  RiLayoutGridLine,
  RiMore2Fill,
  RiShoppingBasket2Fill,
  RiTableLine,
  RiTimeLine,
  RiTruckLine,
} from "@remixicon/react";
import type {
  OrderEntity,
  OrderedMedicineItem,
  OrderStatus,
} from "@/modules/orders/orders.types";
import {
  StatCards,
  type Stat,
} from "@/components/application/dashboard/stat-cards";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import {
  Dropdown,
  DropdownItem,
  DropdownPopover,
  DropdownTrigger,
} from "@/components/base/dropdown/dropdown";
import { Pagination } from "@/components/base/pagination/pagination";
import { SearchField } from "@/components/base/search-field/search-field";
import { Select, SelectItem } from "@/components/base/select/select";
import { DetailSheet } from "@/components/base/sheet/detail-sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@/components/base/table/table";
import { PillTab, PillTabList } from "@/components/base/tabs/pill-tab";
import { toast } from "@/components/base/toast/toast";
import { Breadcrumbs, PageHeader } from "@/components/layout/page-header";

type StatusFilter = "all" | OrderStatus;
type OrderSort = "newest" | "oldest" | "total_desc" | "total_asc";

const TRACKING_STEPS: {
  status: OrderStatus;
  label: string;
  description: string;
}[] = [
  {
    status: "Pending",
    label: "Order Placed",
    description: "Order received from customer",
  },
  {
    status: "Confirmed",
    label: "Confirmed & Packed",
    description: "Medicines verified and packed at pharmacy",
  },
  {
    status: "Out for Delivery",
    label: "Out for Delivery",
    description: "Handed over to delivery rider",
  },
  {
    status: "Delivered",
    label: "Delivered",
    description: "Delivered to customer",
  },
];

function getStepIndex(status: OrderStatus): number {
  const idx = TRACKING_STEPS.findIndex((s) => s.status === status);
  return idx >= 0 ? idx : 0;
}

function getNextStatus(status: OrderStatus): OrderStatus | null {
  switch (status) {
    case "Pending":
      return "Confirmed";
    case "Confirmed":
      return "Out for Delivery";
    case "Out for Delivery":
      return "Delivered";
    default:
      return null;
  }
}

function getStatusColor(status: OrderStatus): "lime" | "purple" | "orange" {
  if (status === "Delivered") return "lime";
  if (status === "Confirmed" || status === "Out for Delivery") return "purple";
  return "orange";
}

function StackedOrderImages({ items }: { items: OrderedMedicineItem[] }) {
  if (!items || items.length === 0) {
    return (
      <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-separator-border bg-background-tertiary-default text-text-tertiary">
        <RiShoppingBasket2Fill className="size-4" />
      </div>
    );
  }

  const visible = items.slice(0, 3);
  const extra = items.length - visible.length;

  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center -space-x-2.5">
        {visible.map((item, idx) => (
          <div
            key={`${item.medicineName}-${idx}`}
            className="h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-separator-border bg-white ring-2 ring-background-secondary-default"
          >
            {item.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={item.image}
                alt={item.medicineName}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-background-tertiary-default text-text-tertiary">
                <RiShoppingBasket2Fill className="size-3.5" />
              </div>
            )}
          </div>
        ))}
        {extra > 0 && (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-separator-border bg-primary-50 text-[11px] font-bold text-primary-700 ring-2 ring-background-secondary-default dark:bg-primary-950/60 dark:text-primary-300">
            +{extra}
          </div>
        )}
      </div>
      <span className="text-caption-1-regular text-text-tertiary">
        {items.length} {items.length === 1 ? "item" : "items"}
      </span>
    </div>
  );
}

export function OrdersClient({
  initialOrders,
}: {
  initialOrders: OrderEntity[];
}) {
  const [orders, setOrders] = useState<OrderEntity[]>(initialOrders);
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sort, setSort] = useState<OrderSort>("newest");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [page, setPage] = useState(1);
  const limit = 10;

  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<OrderEntity | null>(null);

  const statsCards: Stat[] = useMemo(() => {
    const activeCount = orders.filter(
      (o) => o.orderStatus !== "Delivered"
    ).length;
    const deliveredCount = orders.filter(
      (o) => o.orderStatus === "Delivered"
    ).length;
    const revenue = orders.reduce((acc, o) => acc + (o.totalPrice || 0), 0);

    return [
      {
        icon: RiShoppingBasket2Fill,
        label: "Total Orders",
        value: orders.length.toLocaleString(),
        delta: `${activeCount} active`,
        deltaColor: "neutral",
        tone: "purple",
        caption: "All e-pharmacy orders",
      },
      {
        icon: RiTimeLine,
        label: "Pending & In Transit",
        value: activeCount.toLocaleString(),
        delta: "Active",
        deltaColor: activeCount > 0 ? "lime" : "neutral",
        tone: "orange",
        caption: "Awaiting confirmation or delivery",
      },
      {
        icon: RiCheckboxCircleLine,
        label: "Delivered",
        value: deliveredCount.toLocaleString(),
        delta: "Completed",
        deltaColor: "lime",
        tone: "blue",
        caption: "Successfully handed over",
      },
      {
        icon: RiCoinsFill,
        label: "Order Revenue",
        value: `৳${revenue.toLocaleString()}`,
        delta: "BDT",
        deltaColor: "lime",
        tone: "purple",
        caption: "Gross e-pharmacy order total",
      },
    ];
  }, [orders]);

  const filtered = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    const list = orders.filter((order) => {
      if (statusFilter !== "all" && order.orderStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        order.orderNumber.toLowerCase().includes(q) ||
        order.userName.toLowerCase().includes(q) ||
        order.userEmail.toLowerCase().includes(q) ||
        order.userAddress.toLowerCase().includes(q) ||
        order.paymentMethod.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      switch (sort) {
        case "oldest":
          return (
            new Date(a.orderDate).getTime() - new Date(b.orderDate).getTime()
          );
        case "total_desc":
          return b.totalPrice - a.totalPrice;
        case "total_asc":
          return a.totalPrice - b.totalPrice;
        case "newest":
        default:
          return (
            new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime()
          );
      }
    });
  }, [orders, statusFilter, searchInput, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / limit));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = filtered.slice(
    (safePage - 1) * limit,
    safePage * limit
  );
  const startIndex = filtered.length === 0 ? 0 : (safePage - 1) * limit + 1;
  const endIndex = Math.min(safePage * limit, filtered.length);

  async function handleUpdateStatus(id: string, nextStatus: OrderStatus) {
    setUpdatingId(id);
    try {
      const res = await fetch(`/api/v1/admin/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderStatus: nextStatus }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: OrderEntity;
        error?: { message: string };
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error?.message || "Failed to update order");
      }

      const updated = json.data;
      setOrders((prev) => prev.map((o) => (o.id === id ? updated : o)));
      setSelectedOrder((prev) => (prev?.id === id ? updated : prev));
      toast.success(`Order updated to ${nextStatus}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update order");
    } finally {
      setUpdatingId(null);
    }
  }

  function renderOrderActions(order: OrderEntity) {
    const nextStatus = getNextStatus(order.orderStatus);
    const isBusy = updatingId === order.id;

    return (
      <Dropdown>
        <DropdownTrigger
          aria-label={`Actions for ${order.orderNumber}`}
          isDisabled={isBusy}
          className="inline-flex size-8 items-center justify-center rounded-full text-foreground-icon-secondary transition-colors hover:bg-background-tertiary-hover hover:text-foreground-icon-primary disabled:opacity-40"
        >
          <RiMore2Fill className="size-4" />
        </DropdownTrigger>
        <DropdownPopover
          aria-label="Order actions"
          placement="bottom end"
          variant="compact"
          className="w-52"
        >
          <DropdownItem
            onSelect={() => setSelectedOrder(order)}
            className="flex items-center gap-2"
          >
            <RiEyeLine className="size-4 shrink-0" />
            <span>Track &amp; View Details</span>
          </DropdownItem>
          {nextStatus && (
            <DropdownItem
              onSelect={() => void handleUpdateStatus(order.id, nextStatus)}
              className="flex items-center gap-2"
            >
              {nextStatus === "Delivered" ? (
                <RiCheckboxCircleLine className="size-4 shrink-0" />
              ) : (
                <RiTruckLine className="size-4 shrink-0" />
              )}
              <span>Mark as {nextStatus}</span>
            </DropdownItem>
          )}
        </DropdownPopover>
      </Dropdown>
    );
  }

  return (
    <div className="w-full space-y-6 pb-12">
      {/* 1. Page Header */}
      <PageHeader
        title="Orders"
        subtitle="Manage active e-pharmacy orders, track deliveries, and review order history."
      />

      {/* 2. Breadcrumbs */}
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Orders" }]}
      />

      {/* 3. Stat Cards */}
      <StatCards variant="footer" stats={statsCards} />

      {/* 4. Unified BoardUI Table/Grid Card */}
      <div className="flex w-full flex-col gap-4 rounded-3xl border border-separator-border bg-background-secondary-default p-4 shadow-xs sm:p-5">
        {/* Card Top Toolbar */}
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div>
            <p className="text-caption-1-regular text-text-tertiary">
              Total Results
            </p>
            <p className="text-body-medium font-semibold text-text-primary">
              {filtered.length.toLocaleString()}{" "}
              {filtered.length === 1 ? "order" : "orders"}
            </p>
          </div>

          <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
            <Select
              aria-label="Filter by status"
              selectedKey={statusFilter}
              onSelectionChange={(k) => {
                setStatusFilter((String(k) as StatusFilter) || "all");
                setPage(1);
              }}
              size="md"
              triggerClassName="rounded-full h-9 px-3.5 min-w-[160px] justify-between"
            >
              <SelectItem id="all">All Statuses</SelectItem>
              <SelectItem id="Pending">Pending</SelectItem>
              <SelectItem id="Confirmed">Confirmed</SelectItem>
              <SelectItem id="Out for Delivery">Out for Delivery</SelectItem>
              <SelectItem id="Delivered">Delivered</SelectItem>
            </Select>

            <Select
              aria-label="Sort orders"
              selectedKey={sort}
              onSelectionChange={(k) => setSort((String(k) as OrderSort) || "newest")}
              size="md"
              triggerClassName="rounded-full h-9 px-3.5 min-w-[150px] justify-between"
            >
              <SelectItem id="newest">Newest First</SelectItem>
              <SelectItem id="oldest">Oldest First</SelectItem>
              <SelectItem id="total_desc">Highest Total</SelectItem>
              <SelectItem id="total_asc">Lowest Total</SelectItem>
            </Select>

            <SearchField
              aria-label="Search orders"
              placeholder="Search"
              value={searchInput}
              onChange={(val) => {
                setSearchInput(val);
                setPage(1);
              }}
              className="w-full sm:w-56"
            />

            <PillTabList
              aria-label="View mode"
              className="shrink-0 rounded-full border border-separator-border bg-background-tertiary-default p-1"
            >
              <PillTab
                variant="blue"
                icon={RiTableLine}
                isSelected={viewMode === "table"}
                onSelect={() => setViewMode("table")}
                className="px-2.5"
              >
                <span className="sr-only">Table view</span>
              </PillTab>
              <PillTab
                variant="blue"
                icon={RiLayoutGridLine}
                isSelected={viewMode === "grid"}
                onSelect={() => setViewMode("grid")}
                className="px-2.5"
              >
                <span className="sr-only">Grid view</span>
              </PillTab>
            </PillTabList>
          </div>
        </div>

        {/* Table or Grid Content */}
        {viewMode === "table" ? (
          <div className="overflow-hidden rounded-2xl border border-separator-border">
            <Table aria-label="Orders table" size="sm">
            <TableHeader>
              <TableColumn isRowHeader>Order</TableColumn>
              <TableColumn>Items</TableColumn>
              <TableColumn>Customer</TableColumn>
              <TableColumn>Delivery</TableColumn>
              <TableColumn>Payment</TableColumn>
              <TableColumn>Total</TableColumn>
              <TableColumn>Status</TableColumn>
              <TableColumn>Actions</TableColumn>
            </TableHeader>
            <TableBody
              items={paginatedItems}
              renderEmptyState={() => (
                <div className="py-10 text-center text-body-regular text-text-tertiary">
                  No orders match the current filter.
                </div>
              )}
            >
              {(order) => (
                <TableRow
                  key={order.id}
                  onAction={() => setSelectedOrder(order)}
                  className="cursor-pointer"
                >
                  <TableCell>
                    <div className="font-semibold text-text-primary">
                      {order.orderNumber}
                    </div>
                    <div className="text-caption-1-regular text-text-tertiary">
                      {new Date(order.orderDate).toLocaleDateString()}
                    </div>
                  </TableCell>
                  <TableCell>
                    <StackedOrderImages items={order.orderedItems} />
                  </TableCell>
                  <TableCell>
                    <div className="text-body-medium text-text-primary">
                      {order.userName}
                    </div>
                    <div className="max-w-[180px] truncate text-caption-1-regular text-text-tertiary">
                      {order.userAddress}
                    </div>
                  </TableCell>
                  <TableCell>
                    {order.isExpressDelivery ? (
                      <Chip color="purple" variant="subtle">
                        Express 24h
                      </Chip>
                    ) : (
                      <span className="text-caption-1-regular text-text-secondary">
                        {order.isInsideDhaka === false
                          ? "Outside Dhaka"
                          : "Inside Dhaka"}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Chip
                      color={order.paymentStatus === "Paid" ? "lime" : "neutral"}
                      variant="subtle"
                    >
                      {order.paymentMethod} • {order.paymentStatus}
                    </Chip>
                  </TableCell>
                  <TableCell className="font-semibold">
                    ৳{order.totalPrice.toLocaleString()}
                  </TableCell>
                  <TableCell>
                    <Chip
                      color={getStatusColor(order.orderStatus)}
                      variant="subtle"
                    >
                      {order.orderStatus}
                    </Chip>
                  </TableCell>
                  <TableCell>{renderOrderActions(order)}</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          </div>
        ) : paginatedItems.length === 0 ? (
          <div className="py-12 text-center text-body-regular text-text-tertiary">
            No orders match the current filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {paginatedItems.map((order) => (
              <div
                key={order.id}
                onClick={() => setSelectedOrder(order)}
                className="flex cursor-pointer flex-col justify-between gap-3 rounded-2xl border border-separator-border bg-background-tertiary-default p-4 transition hover:border-primary-400"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-body-semibold text-text-primary">
                      {order.orderNumber}
                    </p>
                    <p className="text-caption-1-regular text-text-tertiary">
                      {new Date(order.orderDate).toLocaleString()}
                    </p>
                  </div>
                  <Chip
                    color={getStatusColor(order.orderStatus)}
                    variant="subtle"
                  >
                    {order.orderStatus}
                  </Chip>
                </div>

                <StackedOrderImages items={order.orderedItems} />

                <div className="space-y-1 text-caption-1-regular text-text-secondary">
                  <p className="font-medium text-text-primary">
                    {order.userName}
                  </p>
                  <p className="line-clamp-1">{order.userAddress}</p>
                </div>

                <div className="flex items-center justify-between border-t border-separator-border pt-2.5">
                  <span className="text-body-semibold text-text-primary">
                    ৳{order.totalPrice.toLocaleString()}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {order.isExpressDelivery && (
                      <Chip color="purple" variant="subtle">
                        Express 24h
                      </Chip>
                    )}
                    <Chip
                      color={order.paymentStatus === "Paid" ? "lime" : "neutral"}
                      variant="subtle"
                    >
                      {order.paymentMethod}
                    </Chip>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination Footer */}
        <div className="flex flex-col items-center justify-between gap-3 border-t border-separator-border pt-3 sm:flex-row">
          <p className="text-caption-1-regular text-text-tertiary">
            Showing {startIndex}–{endIndex} of {filtered.length} orders
          </p>
          {totalPages > 1 && (
            <Pagination
              page={safePage}
              totalPages={totalPages}
              onChange={setPage}
            />
          )}
        </div>
      </div>

      {/* Order Tracking Detail Sheet */}
      <DetailSheet
        isOpen={selectedOrder !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedOrder(null);
        }}
        title={selectedOrder ? `Order ${selectedOrder.orderNumber}` : "Order"}
        subtitle={
          selectedOrder
            ? `${selectedOrder.userName} • ${new Date(selectedOrder.orderDate).toLocaleString()}`
            : undefined
        }
      >
        {selectedOrder && (
          <div className="space-y-5">
            <div className="rounded-2xl border border-separator-border bg-background-tertiary-default p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-body-semibold text-text-primary">
                  Order Tracking
                </h3>
                {selectedOrder.estimatedDelivery && (
                  <span className="text-caption-1-semibold text-primary-600 dark:text-primary-400">
                    {selectedOrder.estimatedDelivery}
                  </span>
                )}
              </div>
              <div className="space-y-3">
                {TRACKING_STEPS.map((step, idx) => {
                  const currentIdx = getStepIndex(selectedOrder.orderStatus);
                  const isDone = idx <= currentIdx;
                  const isCurrent = idx === currentIdx;
                  return (
                    <div
                      key={step.status}
                      className="flex items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded-full border text-[11px] font-bold ${
                            isDone
                              ? "border-primary-600 bg-primary-600 text-white"
                              : "border-separator-border text-text-tertiary"
                          }`}
                        >
                          {isDone ? "✓" : idx + 1}
                        </div>
                        <div>
                          <p
                            className={`text-body-medium ${
                              isDone ? "text-text-primary" : "text-text-tertiary"
                            }`}
                          >
                            {step.label}
                          </p>
                          <p className="text-caption-1-regular text-text-tertiary">
                            {step.description}
                          </p>
                        </div>
                      </div>
                      {!isCurrent &&
                        selectedOrder.orderStatus !== "Delivered" && (
                          <Button
                            variant="secondary"
                            size="small"
                            disabled={updatingId === selectedOrder.id}
                            onClick={() =>
                              handleUpdateStatus(selectedOrder.id, step.status)
                            }
                          >
                            Set
                          </Button>
                        )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 rounded-2xl border border-separator-border bg-background-tertiary-default p-4">
              <h3 className="text-body-semibold text-text-primary">
                Delivery &amp; Payment
              </h3>
              <p className="text-caption-1-regular text-text-secondary">
                <strong className="text-text-primary">Address:</strong>{" "}
                {selectedOrder.userAddress}
              </p>
              <p className="text-caption-1-regular text-text-secondary">
                <strong className="text-text-primary">Payment:</strong>{" "}
                {selectedOrder.paymentMethod} ({selectedOrder.paymentStatus})
                {selectedOrder.bkashTrxId
                  ? ` • TrxID: ${selectedOrder.bkashTrxId}`
                  : ""}
              </p>
            </div>

            <div className="space-y-2 rounded-2xl border border-separator-border bg-background-tertiary-default p-4">
              <h3 className="text-body-semibold text-text-primary">
                Items ({selectedOrder.orderedItems.length})
              </h3>
              <div className="divide-y divide-separator-border">
                {selectedOrder.orderedItems.map((item, idx) => (
                  <div
                    key={`${item.medicineName}-${idx}`}
                    className="flex items-center justify-between gap-3 py-2 text-caption-1-regular"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-separator-border bg-white">
                        {item.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.image}
                            alt={item.medicineName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-background-tertiary-default text-text-tertiary">
                            <RiShoppingBasket2Fill className="size-3.5" />
                          </div>
                        )}
                      </div>
                      <span className="text-text-primary">
                        {item.quantity}x {item.medicineName} ({item.unit})
                      </span>
                    </div>
                    <span className="font-semibold text-text-primary">
                      ৳{(item.unitPrice * item.quantity).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
              <div className="space-y-1 border-t border-separator-border pt-2 text-caption-1-regular">
                {selectedOrder.deliveryFee !== undefined && (
                  <div className="flex justify-between text-text-secondary">
                    <span>Delivery Fee</span>
                    <span>৳{selectedOrder.deliveryFee.toLocaleString()}</span>
                  </div>
                )}
                {selectedOrder.vatAmount !== undefined &&
                  selectedOrder.vatAmount > 0 && (
                    <div className="flex justify-between text-text-secondary">
                      <span>VAT</span>
                      <span>৳{selectedOrder.vatAmount.toLocaleString()}</span>
                    </div>
                  )}
                {selectedOrder.extraChargeAmount !== undefined &&
                  selectedOrder.extraChargeAmount > 0 && (
                    <div className="flex justify-between text-text-secondary">
                      <span>
                        {selectedOrder.extraChargeLabel || "Extra Charge"}
                      </span>
                      <span>
                        ৳{selectedOrder.extraChargeAmount.toLocaleString()}
                      </span>
                    </div>
                  )}
                <div className="flex justify-between pt-1 text-body-semibold text-text-primary">
                  <span>Total</span>
                  <span>৳{selectedOrder.totalPrice.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </DetailSheet>
    </div>
  );
}
