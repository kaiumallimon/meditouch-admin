import { z } from "zod";

export const updateOrderStatusSchema = z.object({
  orderStatus: z.enum(["Pending", "Delivered"]),
});

export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
