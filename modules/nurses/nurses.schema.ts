import { z } from "zod";

export const nurseDegreeSchema = z.object({
  degree: z.string().min(2, "Degree is required"),
  year: z.string().min(4, "Year is required"),
  institution: z.string().min(2, "Institution is required"),
});

export const createNurseSchema = z.object({
  name: z.string().min(2, "Name is required"),
  email: z.string().email("Invalid email address"),
  phone: z.string().min(6, "Phone is required"),
  district: z.string().min(2, "District is required"),
  charge: z.coerce.number().nonnegative("Charge must be >= 0"),
  gender: z.enum(["Male", "Female", "Other"]),
  dob: z.string().min(4, "Date of birth is required"),
  image: z.string().url("Valid image URL is required"),
  degrees: z.array(nurseDegreeSchema).min(1, "At least one degree is required"),
});

export const updateNurseSchema = createNurseSchema.partial();

export type CreateNurseInput = z.infer<typeof createNurseSchema>;
export type UpdateNurseInput = z.infer<typeof updateNurseSchema>;
