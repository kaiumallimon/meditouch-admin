export interface NurseDegree {
  degree: string;
  year: string;
  institution: string;
}

export type NurseStatus = "active" | "suspended";

export interface NurseEntity {
  id: string;
  userId?: string;
  name: string;
  email: string;
  phone: string;
  district: string;
  charge: number;
  gender: "Male" | "Female" | "Other";
  dob: string;
  image: string;
  degrees: NurseDegree[];
  status: NurseStatus;
  createdAt: string;
  updatedAt: string;
}

export type NurseSortOption =
  | "newest"
  | "name_asc"
  | "charge_asc"
  | "charge_desc";

export interface NursesStats {
  totalNurses: number;
  activeNurses: number;
  avgCharge: number;
  districtsCount: number;
  districts: string[];
}

export interface PaginatedNursesResult {
  items: NurseEntity[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  stats: NursesStats;
}
