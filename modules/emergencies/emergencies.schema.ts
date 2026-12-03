import { z } from "zod";

export const updateEmergencyStatusSchema = z.object({
  status: z.enum(["pending", "done"]),
});

export type UpdateEmergencyStatusInput = z.infer<typeof updateEmergencyStatusSchema>;
