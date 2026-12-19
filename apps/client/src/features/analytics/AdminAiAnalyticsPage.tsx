import React, { useEffect, useMemo, useState } from "react";
import {
  BrainCircuit,
  Activity,
  Database,
  ShieldCheck,
  RefreshCw,
  Search,
  Sparkles,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Bot,
  X,
  Loader2,
} from "lucide-react";
import {
  ReorderItem,
  useManagerDecisionData,
} from "../decision/hooks/useManagerDecisionData";
import { AiAssistantBox } from "../decision/components/AiAssistantBox";
import styles from "./AdminAiAnalyticsPage.module.scss";

type RiskFilter = "ALL" | "CRITICAL" | "WARNING";

export const AdminAiAnalyticsPage: React.FC = () => {
  const {
    loading,
    errorMsg,
    refetch,
    products,
    orders,
    executiveSummary,
    reorderSuggestions,
    fefoAlerts,
    savedPlans,
    refreshSavedPlans,
    requestDeepExplain,
    askAiAssistant,
  } = useManagerDecisionData();

  const [riskFilter, setRiskFilter] = useState<RiskFilter>("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [deepNotes, setDeepNotes] = useState<Record<string, string>>({});
  const [loadingExplainId, setLoadingExplainId] = useState<string | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);

  useEffect(() => {
    void refreshSavedPlans();
  }, [refreshSavedPlans]);

  useEffect(() => {
    if (!assistantOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAssistantOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [assistantOpen]);

  const aiTelemetry = useMemo(() => {
    const totalProducts = Math.max(1, products.length);
    const alertProducts = reorderSuggestions.length;
    const criticalCount = reorderSuggestions.filter(
      (i) => i.urgency === "CRITICAL",
    ).length;
    const warningCount = reorderSuggestions.filter(
      (i) => i.urgency === "WARNING",
    ).length;
    const urgentFefoCount = fefoAlerts.filter((b) => b.daysLeft <= 30).length;

    const scores = reorderSuggestions
      .map((i) => i.confidenceScore)
      .filter((s): s is number => typeof s === "number" && Number.isFinite(s));
    const avgConfidence =
      scores.length > 0
        ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
        : 80;

    const riskRatioPct = Math.min(
      100,
      Math.round((alertProducts / totalProducts) * 100),
    );

    const primaryMethod =
      reorderSuggestions[0]?.forecastMethod || "AI-Trend-Smoothing";

    return {
      totalProducts: products.length,
      ordersCount: orders.length,
      alertProducts,
      criticalCount,
      warningCount,
      urgentFefoCount,
      avgConfidence,
      riskRatioPct,
      primaryMethod,
      plansCount: savedPlans.length,
    };
  }, [products, orders, reorderSuggestions, fefoAlerts, savedPlans]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return reorderSuggestions.filter((item) => {
      if (riskFilter !== "ALL" && item.urgency !== riskFilter) return false;
      if (!q) return true;
      return (
        item.productName.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.categoryName.toLowerCase().includes(q)
      );
    });
  }, [reorderSuggestions, riskFilter, searchTerm]);

  const activeItem: ReorderItem | null = useMemo(() => {
    if (selectedItemId) {
      const match = reorderSuggestions.find((i) => i.id === selectedItemId);
      if (match) return match;
    }
    return filteredItems[0] ?? reorderSuggestions[0] ?? null;
  }, [selectedItemId, reorderSuggestions, filteredItems]);

  const handleInspectAi = async (itemId: string) => {
    setLoadingExplainId(itemId);
    try {
      const explanation = await requestDeepExplain("ROP", itemId);
      if (explanation) {
        setDeepNotes((prev) => ({ ...prev, [itemId]: explanation }));
      }
    } finally {
      setLoadingExplainId(null);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.heroCard}>
        <div>
          <div className={styles.badgeRow}>
            <span className={styles.aiBadge}>
              <BrainCircuit size={14} /> PharmAI System Telemetry &amp;
              Governance
            </span>
            <span className={styles.modelChip}>
              Mô hình: {aiTelemetry.primaryMethod}
            </span>
          </div>
          <h1 className={styles.title}>
            Trung Tâm Giám Sát &amp; Phân Tích AI Toàn Hệ Thống
          </h1>
          <p className={styles.subtitle}>{executiveSummary}</p>
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.assistantBtn}
            onClick={() => setAssistantOpen(true)}
          >
            <Bot size={15} /> Trợ lý Kiểm toán AI
          </button>
          <button
            type="button"
            className={styles.refreshBtn}
            onClick={() => void refetch()}
          >
            <RefreshCw size={15} /> Đồng bộ lại AI
          </button>
        </div>
      </div>

      {errorMsg && <div className={styles.errorBox}>{errorMsg}</div>}

      <div className={styles.kpiGrid}>
        <div className={`${styles.kpiCard} ${styles.cardEmerald}`}>
          <div className={styles.kpiTop}>
            <span>ĐỘ TIN CẬY DỰ BÁO</span>
            <ShieldCheck size={18} />
          </div>
          <div className={styles.kpiValue}>{aiTelemetry.avgConfidence}%</div>
          <div className={styles.kpiFoot}>
            Dựa trên {aiTelemetry.ordersCount} đơn POS &amp;{" "}
            {aiTelemetry.totalProducts} SKU
          </div>
        </div>

        <div className={`${styles.kpiCard} ${styles.cardAmber}`}>
          <div className={styles.kpiTop}>
            <span>TỶ LỆ SKU CÓ CẢNH BÁO ROP</span>
            <Activity size={18} />
          </div>
          <div className={styles.kpiValue}>
            {aiTelemetry.alertProducts} / {aiTelemetry.totalProducts}
          </div>
          <div className={styles.kpiFoot}>
            {aiTelemetry.criticalCount} nguy cấp · {aiTelemetry.warningCount}{" "}
            cảnh báo ({aiTelemetry.riskRatioPct}%)
          </div>
        </div>

        <div className={`${styles.kpiCard} ${styles.cardRose}`}>
          <div className={styles.kpiTop}>
            <span>LÔ FEFO RỦI RO CAO</span>
            <Clock size={18} />
          </div>
          <div className={styles.kpiValue}>
            {aiTelemetry.urgentFefoCount} lô
          </div>
          <div className={styles.kpiFoot}>
            Tổng {fefoAlerts.length} lô đang được AI giám sát hạn dùng
          </div>
        </div>

        <div className={`${styles.kpiCard} ${styles.cardIndigo}`}>
          <div className={styles.kpiTop}>
            <span>KẾ HOẠCH ĐÃ LƯU</span>
            <Database size={18} />
          </div>
          <div className={styles.kpiValue}>{aiTelemetry.plansCount} phiếu</div>
          <div className={styles.kpiFoot}>
            Truy xuất trực tiếp từ PostgreSQL
          </div>
        </div>
      </div>

      <div className={styles.mainGrid}>
        <div className={styles.matrixCard}>
          <div className={styles.toolbar}>
            <div className={styles.filterGroup}>
              <button
                type="button"
                className={
                  riskFilter === "ALL" ? styles.filterActive : styles.filterBtn
                }
                onClick={() => setRiskFilter("ALL")}
              >
                Tất cả ({reorderSuggestions.length})
              </button>
              <button
                type="button"
                className={
                  riskFilter === "CRITICAL"
                    ? styles.filterActive
                    : styles.filterBtn
                }
                onClick={() => setRiskFilter("CRITICAL")}
              >
                Nguy cấp ({aiTelemetry.criticalCount})
              </button>
              <button
                type="button"
                className={
                  riskFilter === "WARNING"
                    ? styles.filterActive
                    : styles.filterBtn
                }
                onClick={() => setRiskFilter("WARNING")}
              >
                Cảnh báo ROP ({aiTelemetry.warningCount})
              </button>
            </div>

            <label className={styles.searchBox}>
              <Search size={15} />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm thuốc, SKU, nhóm dược phẩm..."
              />
            </label>
          </div>

          {loading ? (
            <div className={styles.emptyState}>
              Đang tổng hợp dữ liệu phân tích &amp; chỉ số mô hình AI...
            </div>
          ) : filteredItems.length === 0 ? (
            <div className={styles.emptyState}>
              Không có mặt hàng nào phù hợp bộ lọc hiện tại.
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Sản phẩm</th>
                    <th>Mức rủi ro</th>
                    <th>Thực tế / Dự báo</th>
                    <th>Độ phủ tồn / ROP</th>
                    <th>Tin cậy</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item) => {
                    const isSelected = activeItem?.id === item.id;
                    const forecastDaily =
                      item.forecastDailyDemand ?? item.avgDailyDemand ?? 0;
                    const coveragePct = Math.min(
                      100,
                      Math.round(
                        (item.currentStock / Math.max(1, item.ropThreshold)) *
                          100,
                      ),
                    );

                    return (
                      <tr
                        key={item.id}
                        className={isSelected ? styles.selectedRow : undefined}
                        onClick={() => setSelectedItemId(item.id)}
                      >
                        <td>
                          <strong>{item.productName}</strong>
                          <div className={styles.subText}>
                            {item.sku} · {item.categoryName}
                          </div>
                        </td>
                        <td>
                          <span
                            className={
                              item.urgency === "CRITICAL"
                                ? styles.badgeCritical
                                : styles.badgeWarning
                            }
                          >
                            {item.urgency === "CRITICAL"
                              ? "CRITICAL"
                              : "WARNING"}
                          </span>
                        </td>
                        <td>
                          <div>
                            Dự báo: <strong>{forecastDaily}</strong>{" "}
                            {item.unitName}/ngày
                          </div>
                          <div className={styles.subText}>
                            POS 30d: {item.avgDailyDemand}/ngày
                          </div>
                        </td>
                        <td>
                          <div className={styles.covText}>
                            {item.currentStock} / {item.ropThreshold}{" "}
                            {item.unitName} ({coveragePct}%)
                          </div>
                          <div className={styles.covTrack}>
                            <div
                              className={styles.covFill}
                              style={{ inlineSize: `${coveragePct}%` }}
                            />
                          </div>
                        </td>
                        <td>
                          <span className={styles.confBadge}>
                            {item.confidenceScore ?? 80}%
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <aside className={styles.diagCard}>
          <div className={styles.diagHeader}>
            <Sparkles size={18} />
            <h3>Chẩn Đoán Mô Hình &amp; Luận Giải AI</h3>
          </div>

          {activeItem ? (
            <>
              <div className={styles.diagProduct}>
                <span className={styles.skuTag}>{activeItem.sku}</span>
                <h4>{activeItem.productName}</h4>
                <div className={styles.diagMeta}>
                  <span>
                    Forecast ID:{" "}
                    <strong>
                      {activeItem.forecastId
                        ? `#${activeItem.forecastId}`
                        : "Live"}
                    </strong>
                  </span>
                  <span>
                    Engine:{" "}
                    <strong>
                      {activeItem.forecastMethod || "AI-Trend-Smoothing"}
                    </strong>
                  </span>
                </div>
              </div>

              <div className={styles.diagBox}>
                <div className={styles.diagBoxTitle}>
                  <AlertTriangle size={14} />
                  <span>Phân tích định lượng &amp; tín hiệu đầu vào</span>
                </div>
                <p>{deepNotes[activeItem.id] || activeItem.aiExplain}</p>
              </div>

              <div className={styles.healthList}>
                <div className={styles.healthRow}>
                  <CheckCircle2 size={15} />
                  <span>
                    Tồn an toàn (Safety Stock):{" "}
                    <strong>
                      {activeItem.safetyStock} {activeItem.unitName}
                    </strong>
                  </span>
                </div>
                <div className={styles.healthRow}>
                  <CheckCircle2 size={15} />
                  <span>
                    Thời gian chờ nhập (Lead Time):{" "}
                    <strong>{activeItem.leadTimeDays} ngày</strong>
                  </span>
                </div>
                <div className={styles.healthRow}>
                  <CheckCircle2 size={15} />
                  <span>
                    Đề xuất nhập bổ sung:{" "}
                    <strong>
                      +{activeItem.suggestedQty} {activeItem.unitName}
                    </strong>
                  </span>
                </div>
              </div>

              <button
                type="button"
                className={styles.inspectBtn}
                disabled={loadingExplainId === activeItem.id}
                onClick={() => void handleInspectAi(activeItem.id)}
              >
                {loadingExplainId === activeItem.id ? (
                  <>
                    <Loader2 size={15} className={styles.spin} /> Đang sinh luận
                    giải AI...
                  </>
                ) : (
                  <>
                    <BrainCircuit size={15} /> Làm mới luận giải AI cho SKU này
                  </>
                )}
              </button>
            </>
          ) : (
            <div className={styles.emptyState}>
              Chưa có dữ liệu SKU cảnh báo để chẩn đoán.
            </div>
          )}
        </aside>
      </div>

      {assistantOpen && (
        <div
          className={styles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-label="Trợ lý Kiểm toán AI"
          onClick={() => setAssistantOpen(false)}
        >
          <div
            className={styles.modalDialog}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalTop}>
              <span>Truy vấn &amp; kiểm toán trạng thái AI toàn hệ thống</span>
              <button
                type="button"
                className={styles.closeBtn}
                aria-label="Đóng"
                onClick={() => setAssistantOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <AiAssistantBox
              executiveSummary={executiveSummary}
              onAsk={askAiAssistant}
            />
          </div>
        </div>
      )}
    </div>
  );
};
