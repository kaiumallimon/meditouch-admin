import { OrdersService } from "@/modules/orders/orders.service";
import { OrdersClient } from "@/components/admin/orders-client";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  let orders = [] as Awaited<ReturnType<OrdersService["list"]>>;
  try {
    orders = await new OrdersService().list();
  } catch {
    orders = [];
  }

  return <OrdersClient initialOrders={orders} />;
}
