export interface IPosOrderBatchAllocation {
  batchId: string;
  batchNumber: string;
  expiryDate: string;
  deductedBaseQty: number;
}

export interface IPosOrderDetailLine {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  unitName: string;
  quantity: number;
  baseUnitName: string;
  baseQuantity: number;
  unitPrice: number;
  subtotal: number;
  batchAllocations?: IPosOrderBatchAllocation[];
}

export interface IPosOrderRecord {
  id: string;
  orderCode: string;
  createdAt: string;
  customerName: string;
  customerPhone?: string;
  staffName: string;
  paymentMethod: "CASH" | "TRANSFER" | "CARD";
  totalAmount: number;
  itemsCount: number;
  items: IPosOrderDetailLine[];
}

export interface IPosHistoryStats {
  totalRevenue: number;
  totalOrders: number;
  averageOrderValue: number;
  cashRevenue: number;
  nonCashRevenue: number;
}
