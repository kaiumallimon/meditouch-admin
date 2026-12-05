export type OrderStatus =
  | "Pending"
  | "Confirmed"
  | "Out for Delivery"
  | "Delivered";

export interface OrderedMedicineItem {
  medicineId?: string;
  medicineName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  image?: string;
}

export interface OrderEntity {
  id: string;
  orderNumber: string;
  userId: string;
  userName: string;
  userEmail: string;
  userPhone?: string;
  userAddress: string;
  isInsideDhaka?: boolean;
  deliveryType?: string;
  deliveryFee?: number;
  isExpressDelivery?: boolean;
  estimatedDelivery?: string;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: OrderStatus;
  subtotal?: number;
  discountTotal?: number;
  vatAmount?: number;
  extraChargeLabel?: string;
  extraChargeAmount?: number;
  totalPrice: number;
  bkashPaymentId?: string;
  bkashTrxId?: string;
  orderedItems: OrderedMedicineItem[];
  orderDate: string;
  deliveryTime?: string;
}
