import { PaymentMethod, PosOrderStatus } from "../enums/pos.enum";

export interface IPosCartItemInput {
  productId: string;
  unitId: string;
  quantity: number;
}

export interface ICreatePosOrderInput {
  customerName?: string;
  customerPhone?: string;
  paymentMethod: PaymentMethod;
  amountPaid: number;
  note?: string;
  items: IPosCartItemInput[];
}

export interface IPosOrderItemResponse {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  unitName: string;
  batchId: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  baseQuantityDeducted: number;
  unitPrice: number;
  subtotal: number;
}

export interface IPosOrderResponse {
  id: string;
  orderCode: string;
  cashierId: string;
  cashierName?: string;
  customerName: string;
  customerPhone?: string;
  paymentMethod: PaymentMethod;
  status: PosOrderStatus;
  totalAmount: number;
  amountPaid: number;
  changeAmount: number;
  createdAt: string;
  items: IPosOrderItemResponse[];
}
