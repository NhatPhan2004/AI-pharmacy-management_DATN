import { useState, useEffect, useCallback, useMemo } from "react";
import { pharmacyApi } from "@/features/inventory/api/pharmacy.api";
import {
  inventoryApi,
  type IPurchaseOrderRow,
  type INearExpiryBatch,
} from "@/features/inventory/api/inventory.api";
import type { IProductItem, IProductUnit } from "@pharmacy/shared";
import { getStoredPharmacySettings } from "../../setting/hooks/useAdminSettings";

export type ReportRangeKey = "7d" | "30d" | "month" | "all";
export type ReportCategoryFilter = "ALL" | "MEDICINE" | "COSMETIC";
export type ReportTabKey = "orders" | "fefo" | "alerts";

export interface IReportFefoRow {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  batchNumber: string;
  expiryDateText: string;
  daysUntilExpiry: number;
  quantityRemaining: number;
  baseUnit: string;
  capitalValue: number;
  riskLevel: "EXPIRED" | "CRITICAL_30" | "NEAR_90" | "SAFE";
  riskLabel: string;
}

export interface IReportAlertRow {
  id: string;
  name: string;
  sku: string;
  categoryName: string;
  stockQty: number;
  threshold: number;
  baseUnitName: string;
  status: "OUT_OF_STOCK" | "LOW_STOCK" | "NEAR_EXPIRY" | "NORMAL";
  statusLabel: string;
}

export interface ISupplierSummaryRow {
  supplierName: string;
  orderCount: number;
  totalCost: number;
  percentage: number;
  color: string;
}

const SUPPLIER_COLORS = [
  "#073B3A",
  "#0D9488",
  "#10B981",
  "#F59E0B",
  "#0284C7",
  "#7C3AED",
];

function isCosmeticProduct(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.includes("kcn") ||
    lower.includes("eucerin") ||
    lower.includes("kem") ||
    lower.includes("sữa rửa mặt") ||
    lower.includes("gel") ||
    lower.includes("decumar") ||
    lower.includes("dược mỹ phẩm")
  );
}

function getRangeStartDate(range: ReportRangeKey): Date | null {
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  if (range === "all") return null;
  if (range === "month") {
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }
  const days = range === "7d" ? 7 : 30;
  const start = new Date(now);
  start.setDate(start.getDate() - (days - 1));
  return start;
}

function getProductStockBase(item: IProductItem): number {
  const extended = item as IProductItem & {
    totalQuantityBase?: number;
    totalStockQuantity?: number;
    stockQuantity?: number;
  };
  return Number(
    extended.totalQuantityBase ??
      extended.totalStockQuantity ??
      extended.stockQuantity ??
      0,
  );
}

export const useAdminReports = () => {
  const [rangeKey, setRangeKey] = useState<ReportRangeKey>("30d");
  const [categoryFilter, setCategoryFilter] =
    useState<ReportCategoryFilter>("ALL");
  const [activeTab, setActiveTab] = useState<ReportTabKey>("orders");

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [products, setProducts] = useState<IProductItem[]>([]);
  const [batches, setBatches] = useState<INearExpiryBatch[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<IPurchaseOrderRow[]>([]);

  const appSettings = getStoredPharmacySettings();
  const nearExpiryDaysLimit = appSettings.nearExpiryAlertDays;
  const defaultSafetyThreshold = appSettings.defaultSafetyStock;

  const fetchReportData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const [overviewRes, ordersRes, batchesRes] = await Promise.allSettled([
        pharmacyApi.getOverview(),
        inventoryApi.getPurchaseOrders(),
        inventoryApi.getNearExpiryBatches(3650),
      ]);

      const overviewPayload =
        overviewRes.status === "fulfilled" ? overviewRes.value : null;
      const productList: IProductItem[] = Array.isArray(
        (overviewPayload as { items?: IProductItem[] } | null)?.items,
      )
        ? (overviewPayload as { items: IProductItem[] }).items
        : [];

      const orderList: IPurchaseOrderRow[] =
        ordersRes.status === "fulfilled" && Array.isArray(ordersRes.value)
          ? ordersRes.value
          : [];

      const batchList: INearExpiryBatch[] =
        batchesRes.status === "fulfilled" && Array.isArray(batchesRes.value)
          ? batchesRes.value
          : [];

      setProducts(productList);
      setPurchaseOrders(orderList);
      setBatches(batchList);
    } catch (err) {
      console.error("Admin Reports Error:", err);
      setError("Không thể tải dữ liệu báo cáo quản trị.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    Promise.resolve().then(async () => {
      if (!active) return;
      await fetchReportData();
    });

    return () => {
      active = false;
    };
  }, [fetchReportData]);

  const filteredProducts = useMemo(() => {
    if (categoryFilter === "ALL") return products;
    return products.filter((item) => {
      const cosmetic = isCosmeticProduct(item.name);
      return categoryFilter === "COSMETIC" ? cosmetic : !cosmetic;
    });
  }, [products, categoryFilter]);

  const filteredProductIds = useMemo(() => {
    return new Set(filteredProducts.map((p) => p.id));
  }, [filteredProducts]);

  const filteredOrders = useMemo(() => {
    const startDate = getRangeStartDate(rangeKey);
    if (!startDate) return purchaseOrders;

    return purchaseOrders.filter((po) => {
      const created = new Date(po.createdAt);
      if (Number.isNaN(created.getTime())) return true;
      return created >= startDate;
    });
  }, [purchaseOrders, rangeKey]);

  const periodImportValue = useMemo(() => {
    return filteredOrders.reduce(
      (sum, po) => sum + Number(po.totalCost || 0),
      0,
    );
  }, [filteredOrders]);

  const fefoRows = useMemo<IReportFefoRow[]>(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return batches
      .filter((batch) => {
        if (
          categoryFilter !== "ALL" &&
          !filteredProductIds.has(batch.productId)
        ) {
          return false;
        }
        return Number(batch.quantityRemaining || 0) > 0;
      })
      .map((batch) => {
        const matchedProduct = products.find((p) => p.id === batch.productId);
        const expDate = new Date(batch.expiryDate);
        expDate.setHours(0, 0, 0, 0);

        const daysUntilExpiry = Math.ceil(
          (expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
        );

        const qty = Number(batch.quantityRemaining || 0);
        const importPrice = Number(batch.importPrice || 0);
        const capitalValue = Math.round(qty * importPrice);

        const baseUnit =
          matchedProduct?.units?.find((u: IProductUnit) => u.isBaseUnit)
            ?.unitName ||
          matchedProduct?.baseUnitName ||
          "Đơn vị";

        let riskLevel: IReportFefoRow["riskLevel"] = "SAFE";
        let riskLabel = `Còn ${daysUntilExpiry} ngày`;

        if (daysUntilExpiry < 0) {
          riskLevel = "EXPIRED";
          riskLabel = `Quá hạn (${Math.abs(daysUntilExpiry)}d)`;
        } else if (daysUntilExpiry <= 30) {
          riskLevel = "CRITICAL_30";
          riskLabel = `Khẩn (≤ 30d)`;
        } else if (daysUntilExpiry <= nearExpiryDaysLimit) {
          riskLevel = "NEAR_90";
          riskLabel = `Cận hạn (${daysUntilExpiry}d)`;
        }

        return {
          id: batch.id,
          productId: batch.productId,
          productName:
            batch.product?.name || matchedProduct?.name || "Sản phẩm dược",
          sku: matchedProduct?.sku || "—",
          batchNumber: batch.batchNumber,
          expiryDateText: expDate.toLocaleDateString("vi-VN"),
          daysUntilExpiry,
          quantityRemaining: qty,
          baseUnit,
          capitalValue,
          riskLevel,
          riskLabel,
        };
      })
      .sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry);
  }, [
    batches,
    categoryFilter,
    filteredProductIds,
    products,
    nearExpiryDaysLimit,
  ]);

  const inventoryMetrics = useMemo(() => {
    let totalCapital = 0;
    let atRiskBatchCount = 0;
    let atRiskCapital = 0;

    for (const row of fefoRows) {
      totalCapital += row.capitalValue;
      if (row.riskLevel !== "SAFE") {
        atRiskBatchCount++;
        atRiskCapital += row.capitalValue;
      }
    }

    let lowOrOutCount = 0;
    let outOfStockCount = 0;

    for (const prod of filteredProducts) {
      const stock = getProductStockBase(prod);
      const threshold = Number(
        prod.safetyStockThreshold ?? defaultSafetyThreshold,
      );
      if (stock <= 0) {
        outOfStockCount++;
        lowOrOutCount++;
      } else if (threshold > 0 && stock <= threshold) {
        lowOrOutCount++;
      }
    }

    return {
      totalCapital: Math.round(totalCapital),
      activeBatchCount: fefoRows.length,
      atRiskBatchCount,
      atRiskCapital: Math.round(atRiskCapital),
      lowOrOutCount,
      outOfStockCount,
    };
  }, [fefoRows, filteredProducts, defaultSafetyThreshold]);

  const alertRows = useMemo<IReportAlertRow[]>(() => {
    const nearExpiryProductIds = new Set(
      fefoRows.filter((r) => r.riskLevel !== "SAFE").map((r) => r.productId),
    );

    return filteredProducts
      .map((item) => {
        const stockQty = getProductStockBase(item);
        const threshold = Number(
          item.safetyStockThreshold ?? defaultSafetyThreshold,
        );
        const isNear = nearExpiryProductIds.has(item.id);

        let status: IReportAlertRow["status"] = "NORMAL";
        let statusLabel = "Bình thường";

        if (stockQty <= 0) {
          status = "OUT_OF_STOCK";
          statusLabel = "Hết hàng";
        } else if (threshold > 0 && stockQty <= threshold) {
          status = "LOW_STOCK";
          statusLabel = "Dưới ngưỡng";
        } else if (isNear || item.status === "NEAR_EXPIRY") {
          status = "NEAR_EXPIRY";
          statusLabel = "Có lô cận hạn";
        }

        return {
          id: item.id,
          name: item.name,
          sku: item.sku,
          categoryName:
            item.categoryName ||
            (isCosmeticProduct(item.name) ? "Dược mỹ phẩm" : "Thuốc"),
          stockQty,
          threshold,
          baseUnitName: item.baseUnitName || "Đơn vị",
          status,
          statusLabel,
        };
      })
      .filter((row) => row.status !== "NORMAL");
  }, [filteredProducts, fefoRows, defaultSafetyThreshold]);

  const supplierSummary = useMemo<ISupplierSummaryRow[]>(() => {
    const map = new Map<string, { orderCount: number; totalCost: number }>();

    for (const po of filteredOrders) {
      const name = po.supplierName || "Nhà cung cấp khác";
      const prev = map.get(name) || { orderCount: 0, totalCost: 0 };
      map.set(name, {
        orderCount: prev.orderCount + 1,
        totalCost: prev.totalCost + Number(po.totalCost || 0),
      });
    }

    const total = Array.from(map.values()).reduce(
      (s, item) => s + item.totalCost,
      0,
    );

    return Array.from(map.entries())
      .map(([supplierName, data], idx) => ({
        supplierName,
        orderCount: data.orderCount,
        totalCost: Math.round(data.totalCost),
        percentage: total > 0 ? Math.round((data.totalCost / total) * 100) : 0,
        color: SUPPLIER_COLORS[idx % SUPPLIER_COLORS.length],
      }))
      .sort((a, b) => b.totalCost - a.totalCost)
      .slice(0, 5);
  }, [filteredOrders]);

  const exportCsv = useCallback(() => {
    const escapeCsv = (val: string | number) => {
      const str = String(val ?? "");
      if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    let headers: string[];
    let rows: (string | number)[][];
    let fileName: string;

    if (activeTab === "orders") {
      fileName = `bao-cao-nhap-kho-${rangeKey}.csv`;
      headers = [
        "Mã chứng từ",
        "Nhà cung cấp",
        "Số lô",
        "Tổng tiền (VND)",
        "Ngày nhập",
      ];
      rows = filteredOrders.map((po) => [
        po.poCode,
        po.supplierName,
        po.itemCount,
        Number(po.totalCost || 0),
        new Date(po.createdAt).toLocaleDateString("vi-VN"),
      ]);
    } else if (activeTab === "fefo") {
      fileName = `bao-cao-lo-fefo-${rangeKey}.csv`;
      headers = [
        "Tên sản phẩm",
        "SKU",
        "Số lô",
        "Hạn dùng",
        "Còn lại (ngày)",
        "Tồn kho",
        "Đơn vị",
        "Giá trị vốn (VND)",
        "Trạng thái",
      ];
      rows = fefoRows.map((r) => [
        r.productName,
        r.sku,
        r.batchNumber,
        r.expiryDateText,
        r.daysUntilExpiry,
        r.quantityRemaining,
        r.baseUnit,
        r.capitalValue,
        r.riskLabel,
      ]);
    } else {
      fileName = `bao-cao-canh-bao-ton-${rangeKey}.csv`;
      headers = [
        "Tên sản phẩm",
        "SKU",
        "Danh mục",
        "Tồn kho",
        "Ngưỡng an toàn",
        "Đơn vị",
        "Cảnh báo",
      ];
      rows = alertRows.map((a) => [
        a.name,
        a.sku,
        a.categoryName,
        a.stockQty,
        a.threshold,
        a.baseUnitName,
        a.statusLabel,
      ]);
    }

    const csvContent =
      "\uFEFF" +
      [headers, ...rows]
        .map((line) => line.map(escapeCsv).join(","))
        .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  }, [activeTab, alertRows, fefoRows, filteredOrders, rangeKey]);

  return {
    rangeKey,
    setRangeKey,
    categoryFilter,
    setCategoryFilter,
    activeTab,
    setActiveTab,
    isLoading,
    error,
    refresh: fetchReportData,
    periodImportValue,
    periodOrdersCount: filteredOrders.length,
    totalCapital: inventoryMetrics.totalCapital,
    activeBatchCount: inventoryMetrics.activeBatchCount,
    lowOrOutCount: inventoryMetrics.lowOrOutCount,
    outOfStockCount: inventoryMetrics.outOfStockCount,
    atRiskBatchCount: inventoryMetrics.atRiskBatchCount,
    atRiskCapital: inventoryMetrics.atRiskCapital,
    filteredOrders,
    fefoRows,
    alertRows,
    supplierSummary,
    exportCsv,
  };
};
