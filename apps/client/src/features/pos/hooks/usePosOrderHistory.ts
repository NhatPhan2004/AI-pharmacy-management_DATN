import { useState, useEffect, useMemo, useCallback } from "react";
import { apiClient } from "../../inventory/api/inventory.api";
import { IPosOrderRecord, IPosHistoryStats } from "../types/order.types";

export interface IPosStaffSummaryItem {
  staffName: string;
  orderCount: number;
  totalRevenue: number;
}

export interface IPosTopProductItem {
  sku: string;
  productName: string;
  baseUnitName: string;
  totalBaseQtySold: number;
  totalRevenue: number;
}

export function usePosOrderHistory(enabled: boolean) {
  const [orders, setOrders] = useState<IPosOrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<
    "ALL" | "CASH" | "TRANSFER" | "CARD"
  >("ALL");
  const [staffFilter, setStaffFilter] = useState<string>("ALL");
  const [selectedOrder, setSelectedOrder] = useState<IPosOrderRecord | null>(
    null,
  );

  const fetchOrders = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    try {
      const res = await apiClient.get<
        { data?: IPosOrderRecord[] } | IPosOrderRecord[]
      >("/pos/orders");
      const raw =
        "data" in res.data && Array.isArray(res.data.data)
          ? res.data.data
          : (res.data as IPosOrderRecord[]);
      setOrders(Array.isArray(raw) ? raw : []);
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    apiClient
      .get<{ data?: IPosOrderRecord[] } | IPosOrderRecord[]>("/pos/orders")
      .then((res) => {
        if (!active) return;
        const raw =
          "data" in res.data && Array.isArray(res.data.data)
            ? res.data.data
            : (res.data as IPosOrderRecord[]);
        setOrders(Array.isArray(raw) ? raw : []);
      })
      .catch(() => {
        if (active) setOrders([]);
      });

    return () => {
      active = false;
    };
  }, [enabled]);

  const staffOptions = useMemo(() => {
    const names = Array.from(
      new Set(
        orders.map((o) => o.staffName).filter((n): n is string => Boolean(n)),
      ),
    );
    return names.sort((a, b) => a.localeCompare(b, "vi"));
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const kw = searchTerm.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesPayment =
        paymentFilter === "ALL" || order.paymentMethod === paymentFilter;
      if (!matchesPayment) return false;

      const matchesStaff =
        staffFilter === "ALL" || order.staffName === staffFilter;
      if (!matchesStaff) return false;

      if (!kw) return true;
      return (
        order.orderCode.toLowerCase().includes(kw) ||
        order.customerName.toLowerCase().includes(kw) ||
        (order.customerPhone && order.customerPhone.includes(kw)) ||
        order.staffName.toLowerCase().includes(kw)
      );
    });
  }, [orders, searchTerm, paymentFilter, staffFilter]);

  const stats: IPosHistoryStats = useMemo(() => {
    const totalOrders = filteredOrders.length;
    const totalRevenue = filteredOrders.reduce(
      (sum, o) => sum + Number(o.totalAmount || 0),
      0,
    );
    const cashRevenue = filteredOrders
      .filter((o) => o.paymentMethod === "CASH")
      .reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
    const nonCashRevenue = totalRevenue - cashRevenue;
    const averageOrderValue =
      totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;

    return {
      totalRevenue,
      totalOrders,
      averageOrderValue,
      cashRevenue,
      nonCashRevenue,
    };
  }, [filteredOrders]);

  const staffSummary: IPosStaffSummaryItem[] = useMemo(() => {
    const map = new Map<string, IPosStaffSummaryItem>();
    for (const order of filteredOrders) {
      const key = order.staffName || "Không rõ";
      const existing = map.get(key) || {
        staffName: key,
        orderCount: 0,
        totalRevenue: 0,
      };
      existing.orderCount += 1;
      existing.totalRevenue += Number(order.totalAmount || 0);
      map.set(key, existing);
    }
    return Array.from(map.values()).sort(
      (a, b) => b.totalRevenue - a.totalRevenue,
    );
  }, [filteredOrders]);

  const topProducts: IPosTopProductItem[] = useMemo(() => {
    const map = new Map<string, IPosTopProductItem>();
    for (const order of filteredOrders) {
      for (const item of order.items || []) {
        const key = item.productId || item.sku || item.productName;
        const existing = map.get(key) || {
          sku: item.sku,
          productName: item.productName,
          baseUnitName: item.baseUnitName || item.unitName,
          totalBaseQtySold: 0,
          totalRevenue: 0,
        };
        existing.totalBaseQtySold += Number(
          item.baseQuantity ?? item.quantity ?? 0,
        );
        existing.totalRevenue += Number(item.subtotal || 0);
        map.set(key, existing);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.totalRevenue - a.totalRevenue)
      .slice(0, 5);
  }, [filteredOrders]);

  const exportOrdersCsv = useCallback(() => {
    const headers = [
      "Ma Hoa Don",
      "Thoi Gian",
      "Khach Hang",
      "SDT",
      "Duoc Si Lap",
      "Hinh Thuc Thanh Toan",
      "So Mat Hang",
      "Tong Tien (VND)",
    ];
    const rows = filteredOrders.map((o) => [
      o.orderCode,
      new Date(o.createdAt).toLocaleString("vi-VN"),
      o.customerName,
      o.customerPhone || "",
      o.staffName,
      o.paymentMethod,
      String(o.itemsCount),
      String(Number(o.totalAmount || 0)),
    ]);

    const csvContent = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","),
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `lich-su-don-pos-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }, [filteredOrders]);

  return {
    orders: filteredOrders,
    stats,
    staffOptions,
    staffSummary,
    topProducts,
    loading,
    searchTerm,
    setSearchTerm,
    paymentFilter,
    setPaymentFilter,
    staffFilter,
    setStaffFilter,
    selectedOrder,
    setSelectedOrder,
    refetchOrders: fetchOrders,
    exportOrdersCsv,
  };
}
