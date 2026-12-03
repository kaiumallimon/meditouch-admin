import { z } from "zod";

export const createAgentSchema = z.object({
  name: z.string().min(2, "Name is required"),
  email: z.string().email("Invalid email address"),
  phone: z.string().min(6, "Phone is required"),
  address: z.string().min(2, "Address/District is required"),
  dob: z.string().min(4, "Date of birth is required"),
  gender: z.enum(["Male", "Female", "Other"]),
  image: z.string().url("Valid image URL is required"),
});

export const updateAgentSchema = createAgentSchema.partial().omit({ email: true });

export type CreateAgentInput = z.infer<typeof createAgentSchema>;
export type UpdateAgentInput = z.infer<typeof updateAgentSchema>;
