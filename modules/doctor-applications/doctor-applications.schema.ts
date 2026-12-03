import { z } from "zod";
import { doctorDegreeSchema } from "@/modules/doctors/doctors.schema";

export const submitDoctorApplicationSchema = z
  .object({
    name: z.string().trim().min(2, "Full name is required"),
    email: z.string().trim().email("Valid email address is required"),
    phone: z.string().trim().min(6, "Valid phone number is required"),
    district: z.string().trim().min(2, "District is required"),
    dob: z.string().trim().min(4, "Date of birth is required"),
    gender: z.enum(["Male", "Female", "Other"]),
    degrees: z
      .array(doctorDegreeSchema)
      .min(1, "At least one academic degree is required"),
    licenseId: z.string().trim().min(3, "Medical license ID is required"),
    licensingAuthority: z
      .string()
      .trim()
      .min(2, "Licensing authority is required")
      .default("BMDC"),
    licenseIssueDate: z.string().trim().min(4, "License issue date is required"),
    licenseExpiryDate: z
      .string()
      .trim()
      .min(4, "License expiry date is required"),
    nationalIdNumber: z
      .string()
      .trim()
      .refine((val) => {
        const digits = val.replace(/[\s-]/g, "");
        return /^(\d{10}|\d{13}|\d{17})$/.test(digits);
      }, "National ID must be 10, 13, or 17 digits"),
    specialization: z.string().trim().min(2, "Specialization is required"),
    visitingFee: z.coerce
      .number()
      .nonnegative("Visiting fee must be 0 or more"),
    hospitalAffiliation: z
      .string()
      .trim()
      .min(2, "Current hospital or clinic affiliation is required"),
    experienceYears: z.coerce
      .number()
      .int()
      .min(0, "Experience years cannot be negative")
      .max(80),
    languages: z
      .string()
      .trim()
      .min(2, "Consultation languages are required"),
    bio: z.string().trim().max(1200).optional().default(""),
    image: z
      .string()
      .url("Valid image URL is required")
      .optional()
      .or(z.literal(""))
      .default(""),
    licenseDocumentUrl: z
      .string()
      .url("Medical license certificate document is required"),
    nidDocumentUrl: z
      .string()
      .url("Government NID / Passport document is required"),
    certificateDocumentUrls: z.array(z.string().url()).optional().default([]),
    acceptedTerms: z
      .boolean()
      .refine((v) => v === true, "You must certify that all details are true"),
  })
  .superRefine((val, ctx) => {
    const expiry = new Date(val.licenseExpiryDate);
    if (!Number.isNaN(expiry.getTime())) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (expiry < today) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["licenseExpiryDate"],
          message: "Medical license appears to be expired",
        });
      }
    }
  });

export const declineDoctorApplicationSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, "Please provide a clear reason for declining (at least 5 characters)")
    .max(500),
});

export type SubmitDoctorApplicationInput = z.infer<
  typeof submitDoctorApplicationSchema
>;
export type DeclineDoctorApplicationInput = z.infer<
  typeof declineDoctorApplicationSchema
>;
