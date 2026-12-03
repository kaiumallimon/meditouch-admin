import { z } from "zod";

export const createEmergencyDoctorSchema = z.object({
  name: z.string().min(2, "Name is required"),
  email: z.string().email("Invalid email address"),
  phone: z.string().min(6, "Phone number is required"),
  specialization: z.string().min(2, "Specialization is required"),
  hospital: z.string().min(2, "Hospital/Clinic is required"),
  district: z.string().min(2, "District is required"),
  gender: z.enum(["Male", "Female", "Other"]),
  dob: z.string().min(4, "Date of birth is required"),
  image: z.string().url("Valid image URL is required"),
});

export const updateEmergencyDoctorSchema = createEmergencyDoctorSchema.partial();

export type CreateEmergencyDoctorInput = z.infer<typeof createEmergencyDoctorSchema>;
export type UpdateEmergencyDoctorInput = z.infer<typeof updateEmergencyDoctorSchema>;
