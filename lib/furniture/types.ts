export type PaymentMode = "CASH" | "UPI" | "CARD" | "BANK" | "UDHAAR";

export type PaymentStatus = "PAID" | "PARTIAL" | "UNPAID";

export type DeliveryStatus = "DELIVERED" | "PENDING";

export interface ShopSettings {
  shopName: string;
  proprietor: string;
  address: string;
  phone: string;
  altPhone: string;
  gstin: string;
  upiId: string;
  instagramId: string;
  facebookId: string;
  invoicePrefix: string;
  defaultGstPercent: number;
  terms: string;
}

export interface CatalogItem {
  id: string;
  sno: number;
  name: string;
  hindiLabel: string;
  category: "Furniture" | "Electronics" | "Bedding";
  defaultPrice: number;
  unit: string;
  defaultDetails?: string;
}

export interface BillItem {
  id: string;
  catalogId?: string;
  name: string;
  details: string;
  qty: number;
  unit: string;
  rate: number;
  discount: number;
  amount: number;
}

export interface PaymentEntry {
  id: string;
  date: string;
  amount: number;
  mode: PaymentMode;
  note?: string;
}

export interface Bill {
  id: string;
  invoiceNumber: string;
  date: string;
  customerName: string;
  customerMobile: string;
  customerAddress: string;
  items: BillItem[];
  subtotal: number;
  discount: number;
  gstPercent: number;
  gstAmount: number;
  transportCharge: number;
  grandTotal: number;
  paidAmount: number;
  balanceDue: number;
  paymentMode: PaymentMode;
  paymentStatus: PaymentStatus;
  deliveryStatus?: DeliveryStatus;
  warrantyNote: string;
  notes: string;
  payments: PaymentEntry[];
  createdAt: string;
  updatedAt: string;
}
