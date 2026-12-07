import { useState, useEffect, useCallback, useMemo } from "react";
import { usersApi } from "../api/users.api";
import {
  ICreateStaffPayload,
  IRoleOption,
  IStaffUser,
  IUpdateStaffPayload,
} from "../types/user.types";

export function useStaffUsers() {
  const [users, setUsers] = useState<IStaffUser[]>([]);
  const [roles, setRoles] = useState<IRoleOption[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [userList, roleList] = await Promise.all([
        usersApi.getUsers({
          search: searchTerm.trim() || undefined,
          role: roleFilter,
          status: statusFilter,
        }),
        usersApi.getRoles().catch(() => []),
      ]);
      setUsers(userList);
      if (roleList.length > 0) {
        setRoles(roleList);
      }
    } catch (err: unknown) {
      const axErr = err as {
        response?: { data?: { message?: string | string[] } };
      };
      const msg = axErr?.response?.data?.message;
      setErrorMsg(
        Array.isArray(msg)
          ? msg.join(", ")
          : msg || "Không tải được danh sách nhân viên.",
      );
    } finally {
      setLoading(false);
    }
  }, [searchTerm, roleFilter, statusFilter]);

  useEffect(() => {
    let active = true;

    const loadInitial = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const [userList, roleList] = await Promise.all([
          usersApi.getUsers({
            search: searchTerm.trim() || undefined,
            role: roleFilter,
            status: statusFilter,
          }),
          usersApi.getRoles().catch(() => []),
        ]);
        if (!active) return;
        setUsers(userList);
        if (roleList.length > 0) {
          setRoles(roleList);
        }
      } catch (err: unknown) {
        if (!active) return;
        const axErr = err as {
          response?: { data?: { message?: string | string[] } };
        };
        const msg = axErr?.response?.data?.message;
        setErrorMsg(
          Array.isArray(msg)
            ? msg.join(", ")
            : msg || "Không tải được danh sách nhân viên.",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void loadInitial();

    return () => {
      active = false;
    };
  }, [searchTerm, roleFilter, statusFilter]);

  const stats = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => u.is_active).length;
    const inactive = total - active;
    const staffCount = users.filter((u) => {
      const r = (u.roleName || u.role?.name || "").toUpperCase();
      return (
        r.includes("STAFF") ||
        r.includes("DƯỢC SĨ") ||
        r.includes("BÁN LẺ") ||
        r.includes("BÁN HÀNG")
      );
    }).length;
    return { total, active, inactive, staffCount };
  }, [users]);

  const createStaff = useCallback(
    async (payload: ICreateStaffPayload) => {
      setSubmitting(true);
      setErrorMsg(null);
      setNoticeMsg(null);
      try {
        await usersApi.createUser(payload);
        setNoticeMsg(`Đã tạo tài khoản "${payload.username}".`);
        await fetchAll();
        return true;
      } catch (err: unknown) {
        const axErr = err as {
          response?: { data?: { message?: string | string[] } };
        };
        const msg = axErr?.response?.data?.message;
        setErrorMsg(
          Array.isArray(msg)
            ? msg.join(", ")
            : msg || "Tạo nhân viên thất bại.",
        );
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [fetchAll],
  );

  const updateStaff = useCallback(
    async (id: string, payload: IUpdateStaffPayload) => {
      setSubmitting(true);
      setErrorMsg(null);
      setNoticeMsg(null);
      try {
        await usersApi.updateUser(id, payload);
        setNoticeMsg("Đã cập nhật thông tin nhân viên.");
        await fetchAll();
        return true;
      } catch (err: unknown) {
        const axErr = err as {
          response?: { data?: { message?: string | string[] } };
        };
        const msg = axErr?.response?.data?.message;
        setErrorMsg(
          Array.isArray(msg)
            ? msg.join(", ")
            : msg || "Cập nhật nhân viên thất bại.",
        );
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [fetchAll],
  );

  const toggleStatus = useCallback(
    async (user: IStaffUser) => {
      setSubmitting(true);
      setErrorMsg(null);
      setNoticeMsg(null);
      try {
        const nextActive = !user.is_active;
        await usersApi.toggleUserStatus(user.id, nextActive);
        setNoticeMsg(
          nextActive
            ? `Đã mở khóa tài khoản "${user.full_name}".`
            : `Đã khóa tài khoản "${user.full_name}".`,
        );
        await fetchAll();
      } catch (err: unknown) {
        const axErr = err as {
          response?: { data?: { message?: string | string[] } };
        };
        const msg = axErr?.response?.data?.message;
        setErrorMsg(
          Array.isArray(msg)
            ? msg.join(", ")
            : msg || "Không thể đổi trạng thái tài khoản.",
        );
      } finally {
        setSubmitting(false);
      }
    },
    [fetchAll],
  );

  const deleteStaff = useCallback(
    async (user: IStaffUser) => {
      setSubmitting(true);
      setErrorMsg(null);
      setNoticeMsg(null);
      try {
        const res = await usersApi.deleteUser(user.id);
        setNoticeMsg(res?.message || `Đã xóa nhân viên "${user.full_name}".`);
        await fetchAll();
      } catch (err: unknown) {
        const axErr = err as {
          response?: { data?: { message?: string | string[] } };
        };
        const msg = axErr?.response?.data?.message;
        setErrorMsg(
          Array.isArray(msg)
            ? msg.join(", ")
            : msg || "Xóa nhân viên thất bại.",
        );
      } finally {
        setSubmitting(false);
      }
    },
    [fetchAll],
  );

  return {
    users,
    roles,
    stats,
    searchTerm,
    setSearchTerm,
    roleFilter,
    setRoleFilter,
    statusFilter,
    setStatusFilter,
    loading,
    submitting,
    errorMsg,
    noticeMsg,
    refetch: fetchAll,
    createStaff,
    updateStaff,
    toggleStatus,
    deleteStaff,
  };
}
