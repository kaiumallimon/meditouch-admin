export interface NurseDegree {
  degree: string;
  year: string;
  institution: string;
}

export interface NurseEntity {
  id: string;
  name: string;
  email: string;
  phone: string;
  district: string;
  charge: number;
  gender: "Male" | "Female" | "Other";
  dob: string;
  image: string;
  degrees: NurseDegree[];
  createdAt: string;
  updatedAt: string;
}
