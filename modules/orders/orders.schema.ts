import { z } from "zod";

export const updateOrderStatusSchema = z.object({
  orderStatus: z.enum([
    "Pending",
    "Confirmed",
    "Out for Delivery",
    "Delivered",
  ]),
});

export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
