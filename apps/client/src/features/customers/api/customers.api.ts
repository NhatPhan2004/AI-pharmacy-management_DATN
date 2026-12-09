import { apiClient } from "../../inventory/api/inventory.api";
import {
  ICreateCustomerPayload,
  ICustomer,
  IUpdateCustomerPayload,
} from "../types/customer.types";

const unwrap = <T>(raw: unknown): T => {
  if (raw && typeof raw === "object" && "data" in raw) {
    const inner = (raw as { data?: unknown }).data;
    if (inner !== undefined) return inner as T;
  }
  return raw as T;
};

export const customersApi = {
  async getCustomers(params?: {
    search?: string;
    status?: string;
  }): Promise<ICustomer[]> {
    const res = await apiClient.get("/customers", { params });
    const data = unwrap<ICustomer[]>(res.data);
    return Array.isArray(data) ? data : [];
  },

  async getCustomerDetail(id: string): Promise<ICustomer> {
    const res = await apiClient.get(`/customers/${id}`);
    return unwrap<ICustomer>(res.data);
  },

  async createCustomer(payload: ICreateCustomerPayload): Promise<ICustomer> {
    const res = await apiClient.post("/customers", payload);
    return unwrap<ICustomer>(res.data);
  },

  async updateCustomer(
    id: string,
    payload: IUpdateCustomerPayload,
  ): Promise<ICustomer> {
    const res = await apiClient.put(`/customers/${id}`, payload);
    return unwrap<ICustomer>(res.data);
  },

  async toggleCustomerStatus(
    id: string,
    is_active: boolean,
  ): Promise<ICustomer> {
    const res = await apiClient.patch(`/customers/${id}/status`, { is_active });
    return unwrap<ICustomer>(res.data);
  },

  async deleteCustomer(
    id: string,
  ): Promise<{ success: boolean; mode?: string; message?: string }> {
    const res = await apiClient.delete(`/customers/${id}`);
    return unwrap<{ success: boolean; mode?: string; message?: string }>(
      res.data,
    );
  },
};
