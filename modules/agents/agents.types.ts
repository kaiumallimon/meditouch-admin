export interface AgentEntity {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  dob: string;
  gender: "Male" | "Female" | "Other";
  image: string;
  createdAt: string;
  updatedAt: string;
}
