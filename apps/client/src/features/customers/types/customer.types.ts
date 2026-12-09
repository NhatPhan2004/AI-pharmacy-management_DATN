export interface ICustomerOrderSummary {
  id: string;
  orderCode: string;
  totalAmount: number;
  paymentMethod: string;
  createdAt: string;
}

export interface ICustomer {
  id: string;
  full_name: string;
  phone?: string | null;
  address?: string | null;
  note?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  orderCount?: number;
  totalSpent?: number;
  lastOrderAt?: string | null;
  orders?: ICustomerOrderSummary[];
}

export interface ICreateCustomerPayload {
  full_name: string;
  phone?: string | null;
  address?: string | null;
  note?: string | null;
  is_active?: boolean;
}

export interface IUpdateCustomerPayload {
  full_name?: string;
  phone?: string | null;
  address?: string | null;
  note?: string | null;
  is_active?: boolean;
}
