"use client";

import { useState } from "react";
import { CheckCircle2, Package, Search } from "lucide-react";
import { toast } from "sonner";
import type { OrderEntity, OrderStatus } from "@/modules/orders/orders.types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Package className="h-6 w-6 text-primary" />
            {mode === "Pending" ? "Pending Orders" : "Order History"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {mode === "Pending"
              ? "Review awaiting e-pharmacy orders and mark them as delivered."
              : "Completed and delivered pharmacy orders."}
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search customer, address, payment..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {mode} Orders ({filtered.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead>Address</TableHead>
                <TableHead>Items</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Status</TableHead>
                {mode === "Pending" && (
                  <TableHead className="text-right">Action</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={mode === "Pending" ? 7 : 6}
                    className="text-center py-8 text-muted-foreground"
                  >
                    {mode === "Pending"
                      ? "No pending orders found."
                      : "No delivered orders found."}
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell>
                      <div className="font-medium">{order.userName}</div>
                      <div className="text-xs text-muted-foreground">
                        {order.userEmail}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate text-sm">
                      {order.userAddress}
                    </TableCell>
                    <TableCell className="text-sm">
                      {order.orderedItems.length} item(s)
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{order.paymentMethod}</Badge>
                    </TableCell>
                    <TableCell className="font-semibold">
                      ৳{order.totalPrice.toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          order.orderStatus === "Delivered"
                            ? "secondary"
                            : "default"
                        }
                      >
                        {order.orderStatus}
                      </Badge>
                    </TableCell>
                    {mode === "Pending" && (
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          disabled={updatingId === order.id}
                          onClick={() => handleMarkDelivered(order.id)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                          Deliver
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
