export interface IRoleOption {
  id: string;
  name: string;
  description?: string;
}

export interface IStaffUser {
  id: string;
  role_id: string;
  roleName: string;
  role?: {
    id: string;
    name: string;
  };
  username: string;
  full_name: string;
  phone?: string | null;
  is_active: boolean;
  created_at: string;
}

export interface ICreateStaffPayload {
  username: string;
  password: string;
  full_name: string;
  phone?: string;
  role_id: string;
  is_active?: boolean;
}

export interface IUpdateStaffPayload {
  username?: string;
  password?: string;
  full_name?: string;
  phone?: string | null;
  role_id?: string;
  is_active?: boolean;
}
