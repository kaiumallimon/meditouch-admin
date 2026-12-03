"use client";

import { useState } from "react";
import { RiCheckboxCircleLine, RiShoppingBag3Line } from "@remixicon/react";
import type { OrderEntity, OrderStatus } from "@/modules/orders/orders.types";
import { Chip } from "@/components/base/badges/chip";
import { Breadcrumbs, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/base/buttons/button";
import { SearchField } from "@/components/base/search-field/search-field";
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@/components/base/table/table";
import { toast } from "@/components/base/toast/toast";

export function OrdersClient({
  initialOrders,
  mode,
}: {
  initialOrders: OrderEntity[];
  mode: OrderStatus;
}) {
  const [orders, setOrders] = useState(initialOrders);
  const [search, setSearch] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const filtered = orders.filter((order) => {
    const q = search.toLowerCase();
    return (
      order.userName.toLowerCase().includes(q) ||
      order.userEmail.toLowerCase().includes(q) ||
      order.userAddress.toLowerCase().includes(q) ||
      order.paymentMethod.toLowerCase().includes(q)
    );
  });

  async function handleMarkDelivered(id: string) {
    setUpdatingId(id);
    try {
      const res = await fetch(`/api/v1/admin/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderStatus: "Delivered" }),
      });
      const json = (await res.json()) as {
        success: boolean;
        error?: { message: string };
      };
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Failed to update order");
      }
      setOrders((prev) => prev.filter((o) => o.id !== id));
      toast.success("Order marked as Delivered");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update order");
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={mode === "Pending" ? "Pending Orders" : "Order History"}
        subtitle={
          mode === "Pending"
            ? "Review awaiting e-pharmacy orders and mark them as delivered."
            : "Completed and delivered pharmacy orders."
        }
        actions={
          <SearchField
            aria-label="Search orders"
            placeholder="Search customer, address, payment..."
            value={search}
            onChange={setSearch}
            className="w-full sm:w-72"
          />
        }
      />

      <Breadcrumbs
        items={
          mode === "Pending"
            ? [{ label: "Home", href: "/" }, { label: "Pending Orders" }]
            : [
                { label: "Home", href: "/" },
                { label: "Pending Orders", href: "/orders" },
                { label: "Order History" },
              ]
        }
      />

      <div className="rounded-3xl border border-separator-border bg-background-secondary-default p-4">
        <div className="mb-3 px-2 text-title-2-semibold text-text-primary">
          {mode} Orders ({filtered.length})
        </div>

        <Table aria-label="Orders table" size="sm">
          <TableHeader>
            <TableColumn isRowHeader>Customer</TableColumn>
            <TableColumn>Address</TableColumn>
            <TableColumn>Items</TableColumn>
            <TableColumn>Payment</TableColumn>
            <TableColumn>Total</TableColumn>
            <TableColumn>Status</TableColumn>
            {mode === "Pending" && <TableColumn>Action</TableColumn>}
          </TableHeader>
          <TableBody
            items={filtered}
            renderEmptyState={() => (
              <div className="py-8 text-center text-body-regular text-text-tertiary">
                {mode === "Pending"
                  ? "No pending orders found."
                  : "No delivered orders found."}
              </div>
            )}
          >
            {(order) => (
              <TableRow key={order.id}>
                <TableCell>
                  <div className="text-body-medium text-text-primary">
                    {order.userName}
                  </div>
                  <div className="text-caption-1-regular text-text-tertiary">
                    {order.userEmail}
                  </div>
                </TableCell>
                <TableCell className="max-w-[200px] truncate">
                  {order.userAddress}
                </TableCell>
                <TableCell>{order.orderedItems.length} item(s)</TableCell>
                <TableCell>
                  <Chip color="neutral" variant="subtle">
                    {order.paymentMethod}
                  </Chip>
                </TableCell>
                <TableCell className="font-semibold">
                  ৳{order.totalPrice.toLocaleString()}
                </TableCell>
                <TableCell>
                  <Chip
                    color={order.orderStatus === "Delivered" ? "lime" : "orange"}
                    variant="subtle"
                  >
                    {order.orderStatus}
                  </Chip>
                </TableCell>
                {mode === "Pending" && (
                  <TableCell>
                    <Button
                      variant="primary"
                      size="small"
                      leadingIcon={RiCheckboxCircleLine}
                      disabled={updatingId === order.id}
                      className="rounded-full"
                      onClick={() => handleMarkDelivered(order.id)}
                    >
                      Deliver
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
