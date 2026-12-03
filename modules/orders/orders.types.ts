export type OrderStatus = "Pending" | "Delivered";

export interface OrderedMedicineItem {
  medicineName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderEntity {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userAddress: string;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: OrderStatus;
  totalPrice: number;
  orderedItems: OrderedMedicineItem[];
  orderDate: string;
  deliveryTime?: string;
}
