import { z } from "zod";

export const doctorDegreeSchema = z.object({
  institution: z.string().min(2, "Institution is required"),
  passedYear: z.string().min(4, "Passed year is required"),
  degree: z.string().min(2, "Degree name is required"),
});

export const createDoctorSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  phone: z.string().min(6, "Phone number is required"),
  district: z.string().min(2, "District is required"),
  dob: z.string().min(4, "Date of birth is required"),
  gender: z.enum(["Male", "Female", "Other"]),
  degrees: z.array(doctorDegreeSchema).min(1, "At least one degree is required"),
  licenseId: z.string().min(2, "License ID is required"),
  specialization: z.string().min(2, "Specialization is required"),
  visitingFee: z.coerce.number().nonnegative("Visiting fee must be >= 0"),
  image: z.string().url("Valid image URL is required").optional().or(z.literal("")),
});

export const updateDoctorSchema = createDoctorSchema.partial().omit({ email: true });

export const setDoctorStatusSchema = z.object({
  status: z.enum(["active", "suspended"]),
});

export const editDoctorIdentitySchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").optional(),
    email: z.string().trim().email("Invalid email address").optional(),
  })
  .refine((v) => v.name !== undefined || v.email !== undefined, {
    message: "Provide at least name or email to update",
  });

export type CreateDoctorInput = z.infer<typeof createDoctorSchema>;
export type UpdateDoctorInput = z.infer<typeof updateDoctorSchema>;
export type SetDoctorStatusInput = z.infer<typeof setDoctorStatusSchema>;
export type EditDoctorIdentityInput = z.infer<typeof editDoctorIdentitySchema>;
