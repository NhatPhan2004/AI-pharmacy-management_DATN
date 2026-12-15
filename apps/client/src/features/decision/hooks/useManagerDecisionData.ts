import { useState, useEffect, useCallback, useMemo } from "react";
import { apiClient } from "../../inventory/api/inventory.api";

export interface ManagerProductOverview {
  id: string;
  sku: string;
  name: string;
  categoryName?: string;
  totalBaseStock: number;
  safetyStockThreshold?: number;
  baseUnitName?: string;
  baseSellingPrice?: number;
  sellingPrice?: number;
  unitPrice?: number;
  nearestBatchNumber?: string;
  nearestExpiryDate?: string;
}

export interface ManagerNearExpiryBatch {
  id: string;
  batchNumber: string;
  expiryDate: string;
  quantityRemaining: number;
  importPrice?: number;
  product?: {
    id: string;
    sku: string;
    name: string;
    categoryName?: string;
    baseUnitName?: string;
  };
}

export interface ManagerPosOrder {
  id: string;
  orderCode: string;
  createdAt: string;
  totalAmount: number;
  paymentMethod?: string;
  staffName?: string;
  items?: Array<{
    productId: string;
    productName: string;
    sku: string;
    unitName: string;
    quantity: number;
    baseQuantity?: number;
    subtotal: number;
  }>;
}

export type DecisionStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface ReorderItem {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  categoryName: string;
  unitName: string;
  unitPrice: number;
  currentStock: number;
  safetyStock: number;
  leadTimeDays: number;
  avgDailyDemand: number;
  ropThreshold: number;
  suggestedQty: number;
  estimatedCost: number;
  urgency: "CRITICAL" | "WARNING" | "NORMAL";
  status: DecisionStatus;
  aiExplain: string;
}

export interface FefoAlertItem {
  id: string;
  batchNumber: string;
  productName: string;
  sku: string;
  expiryDate: string;
  daysLeft: number;
  quantityRemaining: number;
  unitName: string;
  estimatedValue: number;
  aiExplain: string;
}

const STORAGE_DECISION_KEY = "pharmai_manager_decision_map_v1";
const STORAGE_QTY_KEY = "pharmai_manager_custom_qty_v1";

function readStorageMap<T>(key: string): Record<string, T> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, T>)
      : {};
  } catch {
    return {};
  }
}

function unwrapArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (raw && typeof raw === "object") {
    const obj = raw as { data?: unknown; items?: unknown };
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
    if (obj.data && typeof obj.data === "object") {
      const inner = obj.data as { items?: unknown; products?: unknown };
      if (Array.isArray(inner.items)) return inner.items as T[];
      if (Array.isArray(inner.products)) return inner.products as T[];
    }
  }
  return [];
}

async function requestManagerSources() {
  return Promise.allSettled([
    apiClient.get("/products/overview"),
    apiClient.get("/inventory/near-expiry", { params: { days: 90 } }),
    apiClient.get("/pos/orders", { params: { limit: 100 } }),
  ]);
}

export function useManagerDecisionData(leadTimeDays = 3) {
  const [products, setProducts] = useState<ManagerProductOverview[]>([]);
  const [nearExpiryBatches, setNearExpiryBatches] = useState<
    ManagerNearExpiryBatch[]
  >([]);
  const [orders, setOrders] = useState<ManagerPosOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [decisionMap, setDecisionMap] = useState<
    Record<string, DecisionStatus>
  >(() => readStorageMap<DecisionStatus>(STORAGE_DECISION_KEY));
  const [customQtyMap, setCustomQtyMap] = useState<Record<string, number>>(() =>
    readStorageMap<number>(STORAGE_QTY_KEY),
  );
  const [referenceNow] = useState<number>(() => Date.now());

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_DECISION_KEY,
        JSON.stringify(decisionMap),
      );
    } catch {
      // Bỏ qua nếu trình duyệt chặn storage
    }
  }, [decisionMap]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_QTY_KEY,
        JSON.stringify(customQtyMap),
      );
    } catch {
      // Bỏ qua nếu trình duyệt chặn storage
    }
  }, [customQtyMap]);

  const applyResults = useCallback(
    ([prodRes, batchRes, orderRes]: Awaited<
      ReturnType<typeof requestManagerSources>
    >) => {
      setErrorMsg(null);
      if (prodRes.status === "fulfilled") {
        setProducts(unwrapArray<ManagerProductOverview>(prodRes.value.data));
      }
      if (batchRes.status === "fulfilled") {
        setNearExpiryBatches(
          unwrapArray<ManagerNearExpiryBatch>(batchRes.value.data),
        );
      }
      if (orderRes.status === "fulfilled") {
        setOrders(unwrapArray<ManagerPosOrder>(orderRes.value.data));
      }
    },
    [],
  );

  useEffect(() => {
    let active = true;

    requestManagerSources()
      .then((results) => {
        if (!active) return;
        applyResults(results);
      })
      .catch(() => {
        if (active) {
          setErrorMsg("Không thể tải đầy đủ dữ liệu vận hành từ máy chủ.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [applyResults]);

  const refetch = useCallback(async () => {
    setLoading(true);
    try {
      const results = await requestManagerSources();
      applyResults(results);
    } catch {
      setErrorMsg("Không thể tải đầy đủ dữ liệu vận hành từ máy chủ.");
    } finally {
      setLoading(false);
    }
  }, [applyResults]);

  // Tốc độ bán trung bình/ngày theo productId từ lịch sử đơn POS thật
  const dailyDemandByProduct = useMemo(() => {
    const qtyByProd = new Map<string, number>();
    const dates = orders
      .map((o) => new Date(o.createdAt).getTime())
      .filter((t) => Number.isFinite(t));

    const spanDays =
      dates.length >= 2
        ? Math.max(
            1,
            Math.ceil((Math.max(...dates) - Math.min(...dates)) / 86_400_000),
          )
        : 14;

    for (const order of orders) {
      for (const item of order.items || []) {
        const soldBase = Number(item.baseQuantity ?? item.quantity ?? 0);
        qtyByProd.set(
          item.productId,
          (qtyByProd.get(item.productId) ?? 0) + soldBase,
        );
      }
    }

    const avgMap = new Map<string, number>();
    for (const [prodId, totalSold] of qtyByProd.entries()) {
      avgMap.set(prodId, Number((totalSold / spanDays).toFixed(2)));
    }
    return avgMap;
  }, [orders]);

  // Tính ROP, Safety Stock & Gợi ý nhập hàng từ dữ liệu thật
  const reorderSuggestions = useMemo<ReorderItem[]>(() => {
    return products
      .map((p) => {
        const currentStock = Number(p.totalBaseStock ?? 0);
        const safetyStock = Math.max(10, Number(p.safetyStockThreshold ?? 20));
        const avgDailyDemand = dailyDemandByProduct.get(p.id) ?? 0;
        const effectiveDemand = avgDailyDemand > 0 ? avgDailyDemand : 5;
        const ropThreshold = Math.ceil(
          effectiveDemand * leadTimeDays + safetyStock,
        );
        const targetStock = Math.ceil(effectiveDemand * 14 + safetyStock);
        const baseSuggestion = Math.max(0, targetStock - currentStock);
        const suggestedQty = customQtyMap[p.id] ?? baseSuggestion;
        const unitName = p.baseUnitName || "ĐV gốc";

        const rawPrice = Number(
          p.baseSellingPrice ?? p.sellingPrice ?? p.unitPrice ?? 0,
        );
        const unitPrice = rawPrice > 0 ? rawPrice : 2000;
        const estimatedCost = Math.round(suggestedQty * unitPrice * 0.75);

        let urgency: "CRITICAL" | "WARNING" | "NORMAL" = "NORMAL";
        if (currentStock <= safetyStock) urgency = "CRITICAL";
        else if (currentStock <= ropThreshold) urgency = "WARNING";

        const aiExplain =
          currentStock <= safetyStock
            ? `Tồn kho hiện tại (${currentStock} ${unitName}) đã rơi xuống dưới mức an toàn (${safetyStock} ${unitName}), thấp hơn ngưỡng ROP (${ropThreshold} ${unitName}). Với tốc độ bán ~${effectiveDemand} ${unitName}/ngày và Lead Time ${leadTimeDays} ngày, nên duyệt nhập ${suggestedQty} ${unitName} sớm để tránh đứt hàng.`
            : currentStock <= ropThreshold
              ? `Tồn kho (${currentStock} ${unitName}) đã chạm vùng đặt hàng lại ROP (${ropThreshold} ${unitName}). Đề xuất nhập ${suggestedQty} ${unitName} nhằm duy trì đủ tồn cho 14 ngày bán hàng tiếp theo.`
              : `Tồn kho (${currentStock} ${unitName}) đang cao hơn ngưỡng ROP (${ropThreshold} ${unitName}), chưa cần nhập gấp ở chu kỳ này.`;

        return {
          id: p.id,
          productId: p.id,
          sku: p.sku,
          productName: p.name,
          categoryName: p.categoryName || "Dược phẩm",
          unitName,
          unitPrice,
          currentStock,
          safetyStock,
          leadTimeDays,
          avgDailyDemand: effectiveDemand,
          ropThreshold,
          suggestedQty,
          estimatedCost,
          urgency,
          status: decisionMap[p.id] ?? "PENDING",
          aiExplain,
        };
      })
      .filter((item) => item.urgency !== "NORMAL" || item.suggestedQty > 0)
      .sort(
        (a, b) =>
          a.currentStock / Math.max(1, a.ropThreshold) -
          b.currentStock / Math.max(1, b.ropThreshold),
      );
  }, [products, dailyDemandByProduct, leadTimeDays, customQtyMap, decisionMap]);

  // Danh sách lô cận hạn ưu tiên FEFO
  const fefoAlerts = useMemo<FefoAlertItem[]>(() => {
    return nearExpiryBatches
      .map((b) => {
        const expTime = new Date(b.expiryDate).getTime();
        const daysLeft = Math.ceil((expTime - referenceNow) / 86_400_000);
        const qty = Number(b.quantityRemaining ?? 0);
        const price = Number(b.importPrice ?? 0);
        const unitName = b.product?.baseUnitName || "ĐV gốc";

        return {
          id: b.id,
          batchNumber: b.batchNumber,
          productName: b.product?.name || "Sản phẩm",
          sku: b.product?.sku || "",
          expiryDate: b.expiryDate,
          daysLeft,
          quantityRemaining: qty,
          unitName,
          estimatedValue: Math.round(qty * price),
          aiExplain:
            daysLeft <= 0
              ? `Lô ${b.batchNumber} đã hết hạn sử dụng — cần cách ly khỏi quầy bán lẻ ngay.`
              : `Lô ${b.batchNumber} còn ${daysLeft} ngày sử dụng với tồn ${qty} ${unitName}. Cần ưu tiên xuất trước tại quầy POS theo nguyên tắc FEFO.`,
        };
      })
      .filter((b) => b.quantityRemaining > 0)
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [nearExpiryBatches, referenceNow]);

  const setItemStatus = useCallback(
    (productId: string, status: DecisionStatus) => {
      setDecisionMap((prev) => ({ ...prev, [productId]: status }));
    },
    [],
  );

  const setItemSuggestedQty = useCallback((productId: string, qty: number) => {
    setCustomQtyMap((prev) => ({ ...prev, [productId]: Math.max(1, qty) }));
  }, []);

  const approveAllPending = useCallback(() => {
    setDecisionMap((prev) => {
      const next = { ...prev };
      for (const item of reorderSuggestions) {
        if ((next[item.productId] ?? "PENDING") === "PENDING") {
          next[item.productId] = "APPROVED";
        }
      }
      return next;
    });
  }, [reorderSuggestions]);

  const totalRevenue = useMemo(
    () => orders.reduce((sum, o) => sum + Number(o.totalAmount ?? 0), 0),
    [orders],
  );

  const totalStockValue = useMemo(
    () =>
      products.reduce((sum, p) => {
        const rawPrice = Number(
          p.baseSellingPrice ?? p.sellingPrice ?? p.unitPrice ?? 0,
        );
        const price = rawPrice > 0 ? rawPrice : 2000;
        return sum + Number(p.totalBaseStock ?? 0) * price * 0.75;
      }, 0),
    [products],
  );

  return {
    loading,
    errorMsg,
    refetch,
    products,
    orders,
    totalRevenue,
    totalStockValue,
    reorderSuggestions,
    fefoAlerts,
    setItemStatus,
    setItemSuggestedQty,
    approveAllPending,
  };
}
