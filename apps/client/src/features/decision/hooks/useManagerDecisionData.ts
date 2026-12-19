import { useState, useEffect, useCallback, useMemo } from "react";
import { apiClient } from "../../inventory/api/inventory.api";
import { useLiveManagerSettings } from "./useManagerSettings";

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
  forecastDailyDemand?: number;
  forecastId?: number | string | null;
  ropThreshold: number;
  suggestedQty: number;
  estimatedCost: number;
  urgency: "CRITICAL" | "WARNING" | "NORMAL";
  status: DecisionStatus;
  confidenceScore?: number;
  forecastMethod?: string;
  confidenceLabel?: string;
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
  expiryRisk?: string;
  aiExplain: string;
}

export interface SavedReorderPlanSummary {
  id: number | string;
  planCode: string;
  status: string;
  aiExplanationSummary: string | null;
  createdAt: string;
  itemsCount: number | string;
}

export interface SavedReorderPlanDetailItem {
  id: number | string;
  productId: number | string;
  sku: string;
  productName: string;
  unitName: string;
  forecastId: number | string | null;
  currentStock: number;
  suggestedQuantity: number;
  algorithmReasoning: string | null;
  predictedQuantity: number | null;
  confidenceScore: number | null;
  modelUsed: string | null;
}

interface AiOverviewPayload {
  totalRevenue?: number;
  totalStockValue?: number;
  executiveSummary?: string;
  reorderSuggestions?: Array<Omit<ReorderItem, "status">>;
  fefoAlerts?: FefoAlertItem[];
}

const STORAGE_DECISION_KEY = "pharmai_manager_decision_map_v1";
const STORAGE_QTY_KEY = "pharmai_manager_custom_qty_v1";

function readStorageMap<T>(key: string): Record<string, T> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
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

function unwrapAiOverview(raw: unknown): AiOverviewPayload | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as { data?: AiOverviewPayload } & AiOverviewPayload;
  if (
    obj.data &&
    typeof obj.data === "object" &&
    "reorderSuggestions" in obj.data
  ) {
    return obj.data;
  }
  if ("reorderSuggestions" in obj) {
    return obj;
  }
  return null;
}

function unwrapPlansList(raw: unknown): SavedReorderPlanSummary[] {
  if (!raw || typeof raw !== "object") return [];
  const obj = raw as {
    data?: { plans?: unknown };
    plans?: unknown;
  };
  const list = obj.data?.plans ?? obj.plans;
  return Array.isArray(list) ? (list as SavedReorderPlanSummary[]) : [];
}

async function fetchAiOverview(params: {
  leadTimeDays: number;
  forecastCycleDays: number;
  nearExpiryDays: number;
}): Promise<AiOverviewPayload | null> {
  try {
    const aiRes = await apiClient.get("/ai/manager-overview", { params });
    return unwrapAiOverview(aiRes.data);
  } catch {
    return null;
  }
}

async function fetchManagerBundle(params: {
  leadTimeDays: number;
  forecastCycleDays: number;
  nearExpiryDays: number;
}) {
  const [aiPayload, [prodRes, batchRes, orderRes, plansRes]] =
    await Promise.all([
      fetchAiOverview(params),
      Promise.allSettled([
        apiClient.get("/products/overview"),
        apiClient.get("/inventory/near-expiry", {
          params: { days: params.nearExpiryDays },
        }),
        apiClient.get("/pos/orders", { params: { limit: 100 } }),
        apiClient.get("/ai/reorder-plans"),
      ]),
    ]);

  return {
    aiPayload,
    products:
      prodRes.status === "fulfilled"
        ? unwrapArray<ManagerProductOverview>(prodRes.value.data)
        : null,
    batches:
      batchRes.status === "fulfilled"
        ? unwrapArray<ManagerNearExpiryBatch>(batchRes.value.data)
        : null,
    orders:
      orderRes.status === "fulfilled"
        ? unwrapArray<ManagerPosOrder>(orderRes.value.data)
        : null,
    savedPlans:
      plansRes.status === "fulfilled"
        ? unwrapPlansList(plansRes.value.data)
        : null,
  };
}

export function useManagerDecisionData(overrideLeadTimeDays?: number) {
  const settings = useLiveManagerSettings();
  const leadTimeDays = overrideLeadTimeDays ?? settings.leadTimeDays;
  const forecastCycleDays = settings.forecastCycleDays;
  const nearExpiryDays = settings.nearExpiryDays;

  const [products, setProducts] = useState<ManagerProductOverview[]>([]);
  const [nearExpiryBatches, setNearExpiryBatches] = useState<
    ManagerNearExpiryBatch[]
  >([]);
  const [orders, setOrders] = useState<ManagerPosOrder[]>([]);
  const [aiOverview, setAiOverview] = useState<AiOverviewPayload | null>(null);
  const [savedPlans, setSavedPlans] = useState<SavedReorderPlanSummary[]>([]);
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

  useEffect(() => {
    let active = true;

    const runInitialLoad = async () => {
      try {
        const bundle = await fetchManagerBundle({
          leadTimeDays,
          forecastCycleDays,
          nearExpiryDays,
        });
        if (!active) return;
        setErrorMsg(null);
        setAiOverview(bundle.aiPayload);
        if (bundle.products) setProducts(bundle.products);
        if (bundle.batches) setNearExpiryBatches(bundle.batches);
        if (bundle.orders) setOrders(bundle.orders);
        if (bundle.savedPlans) setSavedPlans(bundle.savedPlans);
      } catch {
        if (active) {
          setErrorMsg("Không thể tải đầy đủ dữ liệu phân tích & vận hành.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void runInitialLoad();

    return () => {
      active = false;
    };
  }, [leadTimeDays, forecastCycleDays, nearExpiryDays]);

  const refetch = useCallback(async () => {
    setLoading(true);
    try {
      const bundle = await fetchManagerBundle({
        leadTimeDays,
        forecastCycleDays,
        nearExpiryDays,
      });
      setErrorMsg(null);
      setAiOverview(bundle.aiPayload);
      if (bundle.products) setProducts(bundle.products);
      if (bundle.batches) setNearExpiryBatches(bundle.batches);
      if (bundle.orders) setOrders(bundle.orders);
      if (bundle.savedPlans) setSavedPlans(bundle.savedPlans);
    } catch {
      setErrorMsg("Không thể tải đầy đủ dữ liệu phân tích & vận hành.");
    } finally {
      setLoading(false);
    }
  }, [leadTimeDays, forecastCycleDays, nearExpiryDays]);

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

  const reorderSuggestions = useMemo<ReorderItem[]>(() => {
    if (aiOverview?.reorderSuggestions?.length) {
      return aiOverview.reorderSuggestions.map((item) => {
        const suggestedQty = customQtyMap[item.productId] ?? item.suggestedQty;
        const estimatedCost = Math.round(suggestedQty * item.unitPrice * 0.75);
        return {
          ...item,
          suggestedQty,
          estimatedCost,
          status: decisionMap[item.productId] ?? "PENDING",
        };
      });
    }

    return products
      .map((p) => {
        const currentStock = Number(p.totalBaseStock ?? 0);
        const safetyStock = Math.max(10, Number(p.safetyStockThreshold ?? 20));
        const avgDailyDemand = dailyDemandByProduct.get(p.id) ?? 0;
        const effectiveDemand = avgDailyDemand > 0 ? avgDailyDemand : 5;
        const forecastDailyDemand = Number((effectiveDemand * 1.05).toFixed(2));
        const ropThreshold = Math.ceil(
          forecastDailyDemand * leadTimeDays + safetyStock,
        );
        const targetStock = Math.ceil(
          forecastDailyDemand * forecastCycleDays + safetyStock,
        );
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
          `[Dự báo ${forecastCycleDays} ngày] Sức bán ~${effectiveDemand} ${unitName}/ngày ` +
          `(dự báo ~${forecastDailyDemand} ${unitName}/ngày). Tồn ${currentStock}/${ropThreshold} ${unitName}, ` +
          `gợi ý nhập ${suggestedQty} ${unitName} (Lead Time ${leadTimeDays} ngày).`;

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
          forecastDailyDemand,
          forecastId: null,
          ropThreshold,
          suggestedQty,
          estimatedCost,
          urgency,
          confidenceScore: 76,
          forecastMethod: "Local-Forecast-Fallback",
          confidenceLabel: "Dự phòng cục bộ",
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
  }, [
    aiOverview,
    products,
    dailyDemandByProduct,
    leadTimeDays,
    forecastCycleDays,
    customQtyMap,
    decisionMap,
  ]);

  const fefoAlerts = useMemo<FefoAlertItem[]>(() => {
    if (aiOverview?.fefoAlerts?.length) {
      return aiOverview.fefoAlerts;
    }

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
          expiryRisk:
            daysLeft <= 0 ? "EXPIRED" : daysLeft <= 30 ? "HIGH" : "MEDIUM",
          aiExplain:
            daysLeft <= 0
              ? `Lô ${b.batchNumber} đã hết hạn — cần cách ly khỏi quầy bán lẻ ngay.`
              : `Lô ${b.batchNumber} còn ${daysLeft} ngày sử dụng với tồn ${qty} ${unitName}. Ưu tiên xuất trước theo FEFO.`,
        };
      })
      .filter((b) => b.quantityRemaining > 0)
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [aiOverview, nearExpiryBatches, referenceNow]);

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

  const refreshSavedPlans = useCallback(async () => {
    try {
      const res = await apiClient.get("/ai/reorder-plans");
      setSavedPlans(unwrapPlansList(res.data));
    } catch {
      // Giữ danh sách hiện có nếu chưa kết nối
    }
  }, []);

  const fetchPlanDetail = useCallback(
    async (planId: number | string): Promise<SavedReorderPlanDetailItem[]> => {
      try {
        const res = await apiClient.get(`/ai/reorder-plans/${planId}`);
        const raw = res.data as {
          data?: { items?: unknown };
          items?: unknown;
        };
        const items = raw?.data?.items ?? raw?.items;
        return Array.isArray(items)
          ? (items as SavedReorderPlanDetailItem[])
          : [];
      } catch {
        return [];
      }
    },
    [],
  );

  const saveReorderPlanToDb = useCallback(
    async (userId?: number | string | null) => {
      const approvedItems = reorderSuggestions
        .filter((i) => i.status === "APPROVED" && i.suggestedQty > 0)
        .map((i) => ({
          productId: Number(i.productId),
          forecastId: i.forecastId ? Number(i.forecastId) : null,
          currentStock: Math.round(i.currentStock),
          suggestedQuantity: Math.round(i.suggestedQty),
          algorithmReasoning: i.aiExplain,
        }));

      if (approvedItems.length === 0) {
        return null;
      }

      const res = await apiClient.post("/ai/reorder-plans", {
        createdBy: userId ? Number(userId) : null,
        approvedBy: userId ? Number(userId) : null,
        status: "APPROVED",
        aiExplanationSummary:
          aiOverview?.executiveSummary ||
          `Kế hoạch nhập bổ sung ${approvedItems.length} mặt hàng theo dự báo AI.`,
        items: approvedItems,
      });
      return res.data;
    },
    [reorderSuggestions, aiOverview],
  );

  const requestDeepExplain = useCallback(
    async (type: "ROP" | "FEFO", id: string): Promise<string | null> => {
      try {
        const res = await apiClient.post("/ai/explain-item", {
          type,
          id,
          leadTimeDays,
          forecastCycleDays,
        });
        const data = res.data as {
          data?: { explanation?: string };
          explanation?: string;
        };
        return data?.data?.explanation || data?.explanation || null;
      } catch {
        return null;
      }
    },
    [leadTimeDays, forecastCycleDays],
  );

  const askAiAssistant = useCallback(
    async (question: string): Promise<string> => {
      try {
        const res = await apiClient.post("/ai/assistant", {
          question,
          leadTimeDays,
          forecastCycleDays,
          nearExpiryDays,
        });
        const data = res.data as {
          data?: { answer?: string };
          answer?: string;
        };
        const answer = data?.data?.answer || data?.answer;
        if (answer) return answer;
      } catch {
        // Fallback cục bộ nếu API chưa phản hồi
      }

      const topRop = reorderSuggestions
        .slice(0, 3)
        .map(
          (i) =>
            `• ${i.productName}: tồn ${i.currentStock}/${i.ropThreshold} ${i.unitName}, gợi ý nhập +${i.suggestedQty} ${i.unitName}`,
        )
        .join("\n");
      const topFefo = fefoAlerts
        .slice(0, 3)
        .map(
          (b) =>
            `• ${b.productName} (Lô ${b.batchNumber}): còn ${b.daysLeft} ngày, tồn ${b.quantityRemaining} ${b.unitName}`,
        )
        .join("\n");

      return `Tóm tắt theo dữ liệu hiện tại:\n${topRop || "• Chưa có mặt hàng chạm ROP"}\n${topFefo || "• Chưa có lô cận hạn"}`;
    },
    [
      leadTimeDays,
      forecastCycleDays,
      nearExpiryDays,
      reorderSuggestions,
      fefoAlerts,
    ],
  );

  const totalRevenue = useMemo(
    () =>
      typeof aiOverview?.totalRevenue === "number"
        ? aiOverview.totalRevenue
        : orders.reduce((sum, o) => sum + Number(o.totalAmount ?? 0), 0),
    [aiOverview, orders],
  );

  const totalStockValue = useMemo(
    () =>
      typeof aiOverview?.totalStockValue === "number"
        ? aiOverview.totalStockValue
        : products.reduce((sum, p) => {
            const rawPrice = Number(
              p.baseSellingPrice ?? p.sellingPrice ?? p.unitPrice ?? 0,
            );
            const price = rawPrice > 0 ? rawPrice : 2000;
            return sum + Number(p.totalBaseStock ?? 0) * price * 0.75;
          }, 0),
    [aiOverview, products],
  );

  const executiveSummary =
    aiOverview?.executiveSummary ||
    `Hệ thống phân tích ${reorderSuggestions.length} mặt hàng có tín hiệu nhập hàng và ${fefoAlerts.length} lô cận hạn FEFO.`;

  return {
    loading,
    errorMsg,
    refetch,
    products,
    orders,
    totalRevenue,
    totalStockValue,
    executiveSummary,
    reorderSuggestions,
    fefoAlerts,
    savedPlans,
    setItemStatus,
    setItemSuggestedQty,
    approveAllPending,
    saveReorderPlanToDb,
    refreshSavedPlans,
    fetchPlanDetail,
    requestDeepExplain,
    askAiAssistant,
  };
}
