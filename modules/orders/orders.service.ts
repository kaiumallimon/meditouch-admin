import { AppError } from "@/core/http/response";
import { OrdersRepository } from "./orders.repository";
import { updateOrderStatusSchema } from "./orders.schema";
import type { OrderEntity, OrderStatus } from "./orders.types";

export class OrdersService {
  constructor(private readonly repo = new OrdersRepository()) {}

  async list(status?: OrderStatus, search?: string): Promise<OrderEntity[]> {
    return this.repo.findByStatus(status, search?.trim());
  }

  async updateStatus(
    id: string,
    orderStatus: OrderStatus
  ): Promise<OrderEntity> {
    const parsed = updateOrderStatusSchema.parse({ orderStatus });
    const updated = await this.repo.updateStatus(id, parsed.orderStatus);
    if (!updated) {
      throw new AppError(404, "Order not found", "NOT_FOUND");
    }
    return updated;
  }
}
