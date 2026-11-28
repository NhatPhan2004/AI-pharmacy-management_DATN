export interface IReceiptDetailItem {
  id: string;
  productName: string;
  sku: string;
  batchNumber: string;
  expiryDate: string;
  unitName: string;
  quantity: number;
  baseUnit: string;
  baseQuantity: number;
  costPrice: number;
  lineTotal: number;
}

export interface IReceiptDetailData {
  receiptCode: string;
  createdAt: string;
  supplierName: string;
  invoiceNumber: string;
  creatorName: string;
  note?: string;
  items: IReceiptDetailItem[];
  totalAmount: number;
}
