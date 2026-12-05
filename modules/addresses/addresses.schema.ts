import { z } from "zod";

export const createAddressSchema = z.object({
  label: z.string().trim().min(1, "Label is required").max(40).default("Home"),
  recipientName: z.string().trim().min(2, "Recipient name is required").max(80),
  phone: z.string().trim().min(6, "Phone number is required").max(30),
  isInsideDhaka: z.boolean().default(true),
  area: z.string().trim().min(2, "Area / City is required").max(80),
  streetAddress: z.string().trim().min(4, "Street address is required").max(250),
  isDefault: z.boolean().default(false),
});

export const updateAddressSchema = createAddressSchema.partial();

export interface UserAddressEntity {
  id: string;
  userId: string;
  label: string;
  recipientName: string;
  phone: string;
  isInsideDhaka: boolean;
  area: string;
  streetAddress: string;
  isDefault: boolean;
  createdAt: string;
}
