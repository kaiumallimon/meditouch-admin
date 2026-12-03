export interface DoctorDegree {
  institution: string;
  passedYear: string;
  degree: string;
}

export type DoctorStatus = "active" | "suspended";

export interface DoctorEntity {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string;
  district: string;
  dob: string;
  gender: "Male" | "Female" | "Other";
  degrees: DoctorDegree[];
  licenseId: string;
  specialization: string;
  visitingFee: number;
  image: string;
  status: DoctorStatus;
  licensingAuthority?: string;
  licenseIssueDate?: string;
  licenseExpiryDate?: string;
  nationalIdNumber?: string;
  hospitalAffiliation?: string;
  experienceYears?: number;
  languages?: string;
  bio?: string;
  licenseDocumentUrl?: string;
  nidDocumentUrl?: string;
  certificateDocumentUrls?: string[];
  applicationId?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type DoctorSortOption =
  | "newest"
  | "name_asc"
  | "fee_asc"
  | "fee_desc";

export interface DoctorQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  specialization?: string;
  sort?: DoctorSortOption;
}

export interface DoctorStats {
  totalDoctors: number;
  specializationsCount: number;
  avgFee: number;
  districtsCount: number;
  specializations: string[];
}

export interface PaginatedDoctorsResult {
  items: DoctorEntity[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  stats: DoctorStats;
}
