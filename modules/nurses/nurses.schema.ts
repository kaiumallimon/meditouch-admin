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
  image: z.string().url("Valid image URL is required").optional().or(z.literal("")),
  degrees: z.array(nurseDegreeSchema).min(1, "At least one degree is required"),
});

export const updateNurseSchema = createNurseSchema.partial();

export const setNurseStatusSchema = z.object({
  status: z.enum(["active", "suspended"]),
});

export const editNurseIdentitySchema = z.object({
  name: z.string().trim().min(2, "Name is required").optional(),
  email: z.string().trim().email("Invalid email address").optional(),
  phone: z.string().trim().min(6, "Phone is required").optional(),
  district: z.string().trim().min(2, "District is required").optional(),
  charge: z.coerce.number().nonnegative("Charge must be >= 0").optional(),
});

export type CreateNurseInput = z.infer<typeof createNurseSchema>;
export type UpdateNurseInput = z.infer<typeof updateNurseSchema>;
export type SetNurseStatusInput = z.infer<typeof setNurseStatusSchema>;
export type EditNurseIdentityInput = z.infer<typeof editNurseIdentitySchema>;
