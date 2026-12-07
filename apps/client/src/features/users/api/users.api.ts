import { apiClient } from "../../inventory/api/inventory.api";
import {
  ICreateStaffPayload,
  IRoleOption,
  IStaffUser,
  IUpdateStaffPayload,
} from "../types/user.types";

const unwrap = <T>(raw: unknown): T => {
  if (raw && typeof raw === "object" && "data" in raw) {
    const inner = (raw as { data?: unknown }).data;
    if (inner !== undefined) return inner as T;
  }
  return raw as T;
};

export const usersApi = {
  async getRoles(): Promise<IRoleOption[]> {
    const res = await apiClient.get("/users/roles");
    const data = unwrap<IRoleOption[]>(res.data);
    return Array.isArray(data) ? data : [];
  },

  async getUsers(params?: {
    search?: string;
    role?: string;
    status?: string;
  }): Promise<IStaffUser[]> {
    const res = await apiClient.get("/users", { params });
    const data = unwrap<IStaffUser[]>(res.data);
    return Array.isArray(data) ? data : [];
  },

  async createUser(payload: ICreateStaffPayload): Promise<IStaffUser> {
    const res = await apiClient.post("/users", payload);
    return unwrap<IStaffUser>(res.data);
  },

  async updateUser(
    id: string,
    payload: IUpdateStaffPayload,
  ): Promise<IStaffUser> {
    const res = await apiClient.put(`/users/${id}`, payload);
    return unwrap<IStaffUser>(res.data);
  },

  async toggleUserStatus(id: string, is_active: boolean): Promise<IStaffUser> {
    const res = await apiClient.patch(`/users/${id}/status`, { is_active });
    return unwrap<IStaffUser>(res.data);
  },

  async deleteUser(
    id: string,
  ): Promise<{ success: boolean; mode?: string; message?: string }> {
    const res = await apiClient.delete(`/users/${id}`);
    return unwrap<{ success: boolean; mode?: string; message?: string }>(
      res.data,
    );
  },
};
