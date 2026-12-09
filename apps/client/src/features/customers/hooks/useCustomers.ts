import { useState, useEffect, useCallback, useMemo } from "react";
import { customersApi } from "../api/customers.api";
import {
  ICreateCustomerPayload,
  ICustomer,
  IUpdateCustomerPayload,
} from "../types/customer.types";

export function useCustomers(isAdmin: boolean) {
  const [customers, setCustomers] = useState<ICustomer[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    const run = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const list = await customersApi.getCustomers({
          search: searchTerm.trim() || undefined,
          status: isAdmin ? statusFilter : "ACTIVE",
        });
        if (!active) return;
        setCustomers(list);
      } catch (err: unknown) {
        if (!active) return;
        const axErr = err as {
          response?: { data?: { message?: string | string[] } };
        };
        const msg = axErr?.response?.data?.message;
        setErrorMsg(
          Array.isArray(msg)
            ? msg.join(", ")
            : msg || "Không tải được danh sách khách hàng.",
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    void run();
    return () => {
      active = false;
    };
  }, [searchTerm, statusFilter, isAdmin, reloadKey]);

  const refetch = useCallback(() => {
    setReloadKey((k) => k + 1);
  }, []);

  const stats = useMemo(() => {
    const total = customers.length;
    const active = customers.filter((c) => c.is_active).length;
    const returning = customers.filter((c) => (c.orderCount ?? 0) > 0).length;
    const totalRevenue = customers.reduce(
      (sum, c) => sum + Number(c.totalSpent ?? 0),
      0,
    );
    return { total, active, returning, totalRevenue };
  }, [customers]);

  const createCustomer = useCallback(
    async (payload: ICreateCustomerPayload) => {
      setSubmitting(true);
      setErrorMsg(null);
      setNoticeMsg(null);
      try {
        await customersApi.createCustomer(payload);
        setNoticeMsg(`Đã lưu khách hàng "${payload.full_name}".`);
        refetch();
        return true;
      } catch (err: unknown) {
        const axErr = err as {
          response?: { data?: { message?: string | string[] } };
        };
        const msg = axErr?.response?.data?.message;
        setErrorMsg(
          Array.isArray(msg)
            ? msg.join(", ")
            : msg || "Lưu khách hàng thất bại.",
        );
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [refetch],
  );

  const updateCustomer = useCallback(
    async (id: string, payload: IUpdateCustomerPayload) => {
      setSubmitting(true);
      setErrorMsg(null);
      setNoticeMsg(null);
      try {
        await customersApi.updateCustomer(id, payload);
        setNoticeMsg("Đã cập nhật thông tin khách hàng.");
        refetch();
        return true;
      } catch (err: unknown) {
        const axErr = err as {
          response?: { data?: { message?: string | string[] } };
        };
        const msg = axErr?.response?.data?.message;
        setErrorMsg(
          Array.isArray(msg)
            ? msg.join(", ")
            : msg || "Cập nhật khách hàng thất bại.",
        );
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [refetch],
  );

  const toggleStatus = useCallback(
    async (customer: ICustomer) => {
      setSubmitting(true);
      setErrorMsg(null);
      setNoticeMsg(null);
      try {
        const nextActive = !customer.is_active;
        await customersApi.toggleCustomerStatus(customer.id, nextActive);
        setNoticeMsg(
          nextActive
            ? `Đã kích hoạt lại khách hàng "${customer.full_name}".`
            : `Đã ngừng hoạt động khách hàng "${customer.full_name}".`,
        );
        refetch();
      } catch (err: unknown) {
        const axErr = err as {
          response?: { data?: { message?: string | string[] } };
        };
        const msg = axErr?.response?.data?.message;
        setErrorMsg(
          Array.isArray(msg)
            ? msg.join(", ")
            : msg || "Không thể đổi trạng thái khách hàng.",
        );
      } finally {
        setSubmitting(false);
      }
    },
    [refetch],
  );

  const deleteCustomer = useCallback(
    async (customer: ICustomer) => {
      setSubmitting(true);
      setErrorMsg(null);
      setNoticeMsg(null);
      try {
        const res = await customersApi.deleteCustomer(customer.id);
        setNoticeMsg(
          res?.message || `Đã xử lý khách hàng "${customer.full_name}".`,
        );
        refetch();
      } catch (err: unknown) {
        const axErr = err as {
          response?: { data?: { message?: string | string[] } };
        };
        const msg = axErr?.response?.data?.message;
        setErrorMsg(
          Array.isArray(msg)
            ? msg.join(", ")
            : msg || "Xóa khách hàng thất bại.",
        );
      } finally {
        setSubmitting(false);
      }
    },
    [refetch],
  );

  return {
    customers,
    stats,
    searchTerm,
    setSearchTerm,
    statusFilter,
    setStatusFilter,
    loading,
    submitting,
    errorMsg,
    noticeMsg,
    refetch,
    createCustomer,
    updateCustomer,
    toggleStatus,
    deleteCustomer,
  };
}
