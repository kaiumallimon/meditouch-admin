import type { DoctorDegree } from "@/modules/doctors/doctors.types";

export type DoctorApplicationStatus = "pending" | "approved" | "declined";

export interface DoctorVerificationChecks {
  emailAvailable: boolean;
  licenseAvailable: boolean;
  nidAvailable: boolean;
  licenseNotExpired: boolean;
}

export interface DoctorApplicationEntity {
  id: string;
  name: string;
  email: string;
  phone: string;
  district: string;
  dob: string;
  gender: "Male" | "Female" | "Other";
  degrees: DoctorDegree[];
  licenseId: string;
  licensingAuthority: string;
  licenseIssueDate: string;
  licenseExpiryDate: string;
  nationalIdNumber: string;
  specialization: string;
  visitingFee: number;
  hospitalAffiliation: string;
  experienceYears: number;
  languages: string;
  bio: string;
  image: string;
  licenseDocumentUrl: string;
  nidDocumentUrl: string;
  certificateDocumentUrls: string[];
  acceptedTerms: boolean;
  status: DoctorApplicationStatus;
  verificationChecks: DoctorVerificationChecks;
  reviewedBy?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  approvedDoctorId?: string;
  createdAt: string;
  updatedAt: string;
}

export type DoctorApplicationSortOption = "newest" | "oldest" | "name_asc";

export interface DoctorApplicationsStats {
  total: number;
  pending: number;
  approved: number;
  declined: number;
}

export interface PaginatedDoctorApplicationsResult {
  items: DoctorApplicationEntity[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  stats: DoctorApplicationsStats;
}
