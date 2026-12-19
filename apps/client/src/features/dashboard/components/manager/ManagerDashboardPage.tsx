import React from "react";
import { useNavigate } from "react-router-dom";
import {
  TrendingUp,
  AlertCircle,
  Clock,
  Sparkles,
  ArrowRight,
  BarChart3,
  RefreshCw,
  BrainCircuit,
  ShieldAlert,
} from "lucide-react";
import { useManagerDecisionData } from "../../../decision/hooks/useManagerDecisionData";
import { AiAssistantBox } from "../../../decision/components/AiAssistantBox";
import styles from "./ManagerDashboardPage.module.scss";

export const ManagerDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    loading,
    errorMsg,
    refetch,
    orders,
    totalRevenue,
    totalStockValue,
    executiveSummary,
    reorderSuggestions,
    fefoAlerts,
    askAiAssistant,
  } = useManagerDecisionData();

  const urgentFefo = fefoAlerts.filter((b) => b.daysLeft <= 45);
  const pendingCount = reorderSuggestions.filter(
    (i) => i.status === "PENDING",
  ).length;
  const criticalCount = reorderSuggestions.filter(
    (i) => i.urgency === "CRITICAL",
  ).length;

  const leadItem = reorderSuggestions[0];
  const leadBatch = fefoAlerts[0];

  return (
    <div className={styles.container}>
      <div className={styles.heroCard}>
        <div>
          <div className={styles.badgeRow}>
            <span className={styles.badge}>PharmAI Decision Engine</span>
            <span className={styles.aiModelTag}>
              <BrainCircuit size={13} /> Dự báo nhu cầu &amp; Tối ưu ROP/FEFO
            </span>
          </div>
          <h1 className={styles.heroTitle}>Trung tâm Hỗ trợ Ra quyết định</h1>
          <p className={styles.heroSubtitle}>
            Xin chào, <strong>Phan Như Nhật</strong>. {executiveSummary}
          </p>
        </div>

        <div className={styles.heroActions}>
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={() => navigate("/decision-ai")}
          >
            <Sparkles size={16} /> Duyệt gợi ý nhập hàng AI ({pendingCount})
          </button>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={() => navigate("/reports")}
          >
            <BarChart3 size={16} /> Báo cáo
          </button>
          <button
            type="button"
            className={styles.ghostBtn}
            onClick={() => void refetch()}
          >
            <RefreshCw size={15} /> Làm mới
          </button>
        </div>
      </div>

      {errorMsg && <div className={styles.errorBox}>{errorMsg}</div>}

      <div className={styles.kpiGrid}>
        <div className={`${styles.kpiCard} ${styles.kpiGreen}`}>
          <div className={styles.kpiTop}>
            <span>DOANH THU ĐƠN POS</span>
            <TrendingUp size={20} />
          </div>
          <div className={styles.kpiValue}>
            {totalRevenue.toLocaleString("vi-VN")} đ
          </div>
          <div className={styles.kpiTag}>{orders.length} hóa đơn bán lẻ</div>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiAmber}`}>
          <div className={styles.kpiTop}>
            <span>MẶT HÀNG DƯỚI ROP</span>
            <AlertCircle size={20} />
          </div>
          <div className={styles.kpiValue}>
            {reorderSuggestions.length} mặt hàng
          </div>
          <div className={styles.kpiTag}>
            {criticalCount} nguy cấp · {pendingCount} chờ duyệt
          </div>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiRed}`}>
          <div className={styles.kpiTop}>
            <span>LÔ CẬN HẠN FEFO</span>
            <Clock size={20} />
          </div>
          <div className={styles.kpiValue}>{urgentFefo.length} lô</div>
          <div className={styles.kpiTag}>
            {fefoAlerts.length} lô trong giám sát FEFO
          </div>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiBlue}`}>
          <div className={styles.kpiTop}>
            <span>VỐN TỒN KHO ƯỚC TÍNH</span>
            <BarChart3 size={20} />
          </div>
          <div className={styles.kpiValue}>
            {Math.round(totalStockValue).toLocaleString("vi-VN")} đ
          </div>
          <div className={styles.kpiTag}>Định giá theo tồn đơn vị gốc</div>
        </div>
      </div>

      <div className={styles.mainGrid}>
        <div className={styles.panelCard}>
          <div className={styles.panelHeader}>
            <div>
              <h3>Tín Hiệu Ưu Tiên Từ Mô Hình ROP &amp; FEFO</h3>
              <p>
                Xếp hạng theo mức độ cấp bách tồn kho và hạn sử dụng thực tế
              </p>
            </div>
          </div>

          {loading ? (
            <div className={styles.emptyText}>
              AI đang tổng hợp dữ liệu bán hàng, tồn kho và hạn lô...
            </div>
          ) : (
            <div className={styles.alertList}>
              {reorderSuggestions.slice(0, 3).map((item) => {
                const daily = Math.max(
                  0.1,
                  item.forecastDailyDemand ?? item.avgDailyDemand ?? 1,
                );
                const estDaysLeft = Math.floor(item.currentStock / daily);
                const ratioPct = Math.min(
                  100,
                  Math.round(
                    (item.currentStock / Math.max(1, item.ropThreshold)) * 100,
                  ),
                );

                return (
                  <div key={item.id} className={styles.alertRow}>
                    <div className={styles.alertMain}>
                      <div className={styles.alertTitleLine}>
                        <span
                          className={
                            item.urgency === "CRITICAL"
                              ? styles.tagCritical
                              : styles.tagRop
                          }
                        >
                          {item.urgency === "CRITICAL" ? "NGUY CẤP ROP" : "ROP"}
                        </span>
                        <strong>{item.productName}</strong>
                        <small>({item.sku})</small>
                        {item.confidenceLabel && (
                          <span className={styles.metaChip}>
                            {item.confidenceLabel}
                          </span>
                        )}
                      </div>
                      <div className={styles.alertSub}>
                        Tồn <strong>{item.currentStock}</strong> / ROP{" "}
                        <strong>{item.ropThreshold}</strong> {item.unitName} ·
                        Dự báo <strong>{daily}</strong> {item.unitName}/ngày (~
                        {estDaysLeft} ngày tồn) · Nhập gợi ý{" "}
                        <strong>+{item.suggestedQty}</strong> {item.unitName}
                      </div>
                      <div className={styles.progressTrack}>
                        <div
                          className={styles.progressFill}
                          style={{ width: `${ratioPct}%` }}
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      className={styles.miniBtn}
                      onClick={() => navigate("/decision-ai")}
                    >
                      Xử lý <ArrowRight size={14} />
                    </button>
                  </div>
                );
              })}

              {fefoAlerts.slice(0, 2).map((batch) => (
                <div key={batch.id} className={styles.alertRow}>
                  <div className={styles.alertMain}>
                    <div className={styles.alertTitleLine}>
                      <span className={styles.tagFefo}>FEFO</span>
                      <strong>{batch.productName}</strong>
                      <code className={styles.batchCode}>
                        {batch.batchNumber}
                      </code>
                    </div>
                    <div className={styles.alertSub}>
                      Còn <strong>{batch.daysLeft} ngày</strong> sử dụng · Tồn{" "}
                      <strong>{batch.quantityRemaining}</strong>{" "}
                      {batch.unitName} · Ưu tiên xuất trước tại quầy
                    </div>
                  </div>
                  <button
                    type="button"
                    className={styles.miniBtn}
                    onClick={() => navigate("/reports")}
                  >
                    Xem lô <ArrowRight size={14} />
                  </button>
                </div>
              ))}

              {reorderSuggestions.length === 0 && fefoAlerts.length === 0 && (
                <div className={styles.emptyText}>
                  Tồn kho và hạn sử dụng các lô hiện ở trạng thái ổn định.
                </div>
              )}
            </div>
          )}
        </div>

        <div className={styles.aiInsightCard}>
          <div>
            <div className={styles.aiHeader}>
              <Sparkles size={18} />
              <span>AI Explain — Phân tích ngữ cảnh điều hành</span>
            </div>

            <div className={styles.aiBody}>
              {leadItem ? (
                <div className={styles.insightBlock}>
                  <div className={styles.insightLabel}>
                    <ShieldAlert size={14} />
                    <span>
                      Đề xuất ưu tiên: {leadItem.productName} (
                      {leadItem.forecastMethod || "AI-Forecast"})
                    </span>
                  </div>
                  <p>
                    Mặt hàng hiện còn <strong>{leadItem.currentStock}</strong>{" "}
                    {leadItem.unitName} so với ngưỡng ROP{" "}
                    <strong>{leadItem.ropThreshold}</strong> {leadItem.unitName}
                    . Mô hình dự báo nhu cầu khoảng{" "}
                    <strong>
                      {leadItem.forecastDailyDemand ?? leadItem.avgDailyDemand}
                    </strong>{" "}
                    {leadItem.unitName}/ngày với Lead Time{" "}
                    <strong>{leadItem.leadTimeDays} ngày</strong>, khuyến nghị
                    nhập <strong>{leadItem.suggestedQty}</strong>{" "}
                    {leadItem.unitName} để tránh đứt gãy nguồn cung.
                  </p>
                </div>
              ) : (
                <p>
                  Tồn kho các mặt hàng hiện nằm trên ngưỡng đặt hàng lại. Hệ
                  thống tiếp tục cập nhật dự báo từ giao dịch POS và hạn lô.
                </p>
              )}

              {leadBatch && (
                <div className={styles.insightBlock}>
                  <div className={styles.insightLabel}>
                    <Clock size={14} />
                    <span>
                      Cảnh báo FEFO: Lô {leadBatch.batchNumber} (
                      {leadBatch.productName})
                    </span>
                  </div>
                  <p>
                    Còn <strong>{leadBatch.daysLeft} ngày</strong> sử dụng với{" "}
                    <strong>{leadBatch.quantityRemaining}</strong>{" "}
                    {leadBatch.unitName}. Nên ưu tiên điều phối xuất trước tại
                    quầy bán lẻ để giảm rủi ro hao hụt cận hạn.
                  </p>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            className={styles.linkBtn}
            onClick={() => navigate("/decision-ai")}
          >
            Mở trung tâm duyệt đề xuất AI <ArrowRight size={15} />
          </button>
        </div>
      </div>

      <AiAssistantBox
        executiveSummary={executiveSummary}
        onAsk={askAiAssistant}
      />
    </div>
  );
};
