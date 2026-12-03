import { OrdersService } from "@/modules/orders/orders.service";
import { OrdersClient } from "@/components/admin/orders-client";

export const dynamic = "force-dynamic";

export default async function OrderHistoryPage() {
  let orders = [] as Awaited<ReturnType<OrdersService["list"]>>;
  try {
    orders = await new OrdersService().list("Delivered");
  } catch {
    orders = [];
  }

  return <OrdersClient initialOrders={orders} mode="Delivered" />;
}
