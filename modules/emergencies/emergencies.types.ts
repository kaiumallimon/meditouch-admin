export type EmergencyStatus = "pending" | "done";

export interface EmergencyEntity {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userPhone: string;
  userImage: string;
  service: string;
  status: EmergencyStatus;
  location: {
    lat: number;
    lng: number;
    address?: string;
  };
  requestTime: string;
}
