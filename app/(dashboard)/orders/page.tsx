import { OrdersService } from "@/modules/orders/orders.service";
import { OrdersClient } from "@/components/admin/orders-client";

export const dynamic = "force-dynamic";

export default async function PendingOrdersPage() {
  let orders = [] as Awaited<ReturnType<OrdersService["list"]>>;
  try {
    orders = await new OrdersService().list("Pending");
  } catch {
    orders = [];
  }

  return <OrdersClient initialOrders={orders} mode="Pending" />;
}
