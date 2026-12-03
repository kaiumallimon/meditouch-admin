export interface DoctorDegree {
  institution: string;
  passedYear: string;
  degree: string;
}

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
  createdAt: string;
  updatedAt: string;
}
