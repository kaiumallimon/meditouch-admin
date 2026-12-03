export interface EmergencyDoctorEntity {
  id: string;
  name: string;
  email: string;
  phone: string;
  specialization: string;
  hospital: string;
  district: string;
  gender: "Male" | "Female" | "Other";
  dob: string;
  image: string;
  createdAt: string;
  updatedAt: string;
}
