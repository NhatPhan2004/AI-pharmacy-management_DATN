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
} from "lucide-react";
import { useManagerDecisionData } from "../../../decision/hooks/useManagerDecisionData";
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
    reorderSuggestions,
    fefoAlerts,
  } = useManagerDecisionData(3);

  const urgentFefo = fefoAlerts.filter((b) => b.daysLeft <= 45);
  const pendingCount = reorderSuggestions.filter(
    (i) => i.status === "PENDING",
  ).length;

  return (
    <div className={styles.container}>
      <div className={styles.heroCard}>
        <div>
          <span className={styles.badge}>Điều phối & Hỗ trợ quyết định</span>
          <h1 className={styles.heroTitle}>
            Trung tâm Hỗ trợ Ra quyết định (Manager)
          </h1>
          <p className={styles.heroSubtitle}>
            Xin chào, <strong>Phan Như Nhật</strong>. Theo dõi tồn kho ROP, lô
            cận hạn FEFO và duyệt đề xuất nhập hàng dựa trên dữ liệu thực.
          </p>
        </div>

        <div className={styles.heroActions}>
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={() => navigate("/decision")}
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
            <span>DOANH THU ĐƠN POS GHI NHẬN</span>
            <TrendingUp size={18} />
          </div>
          <div className={styles.kpiValue}>
            {totalRevenue.toLocaleString("vi-VN")} đ
          </div>
          <div className={styles.kpiTag}>{orders.length} hóa đơn bán lẻ</div>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiAmber}`}>
          <div className={styles.kpiTop}>
            <span>MẶT HÀNG CHẠM / DƯỚI ROP</span>
            <AlertCircle size={18} />
          </div>
          <div className={styles.kpiValue}>
            {reorderSuggestions.length} mặt hàng
          </div>
          <div className={styles.kpiTag}>
            {pendingCount} đề xuất đang chờ duyệt
          </div>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiRed}`}>
          <div className={styles.kpiTop}>
            <span>LÔ CẬN HẠN FEFO (&le; 45 NGÀY)</span>
            <Clock size={18} />
          </div>
          <div className={styles.kpiValue}>{urgentFefo.length} lô</div>
          <div className={styles.kpiTag}>
            Tổng {fefoAlerts.length} lô theo dõi trong 90 ngày
          </div>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiBlue}`}>
          <div className={styles.kpiTop}>
            <span>VỐN TỒN KHO ƯỚC TÍNH</span>
            <BarChart3 size={18} />
          </div>
          <div className={styles.kpiValue}>
            {Math.round(totalStockValue).toLocaleString("vi-VN")} đ
          </div>
          <div className={styles.kpiTag}>Quy đổi theo đơn vị gốc</div>
        </div>
      </div>

      <div className={styles.mainGrid}>
        <div className={styles.panelCard}>
          <div className={styles.panelHeader}>
            <div>
              <h3>Cảnh Báo Chạm Ngưỡng ROP & Lô Cận Hạn FEFO</h3>
              <p>Tổng hợp trực tiếp từ tồn kho thực tế và hạn sử dụng lô</p>
            </div>
          </div>

          {loading ? (
            <div className={styles.emptyText}>Đang tổng hợp dữ liệu...</div>
          ) : (
            <div className={styles.alertList}>
              {reorderSuggestions.slice(0, 3).map((item) => (
                <div key={item.id} className={styles.alertRow}>
                  <div>
                    <span className={styles.tagRop}>ROP</span>{" "}
                    <strong>{item.productName}</strong>{" "}
                    <small>({item.sku})</small>
                    <div className={styles.alertSub}>
                      Tồn: <strong>{item.currentStock}</strong> / ROP:{" "}
                      <strong>{item.ropThreshold}</strong> {item.unitName} • Gợi
                      ý nhập: <strong>{item.suggestedQty}</strong>{" "}
                      {item.unitName}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={styles.miniBtn}
                    onClick={() => navigate("/decision")}
                  >
                    Xử lý <ArrowRight size={14} />
                  </button>
                </div>
              ))}

              {fefoAlerts.slice(0, 2).map((batch) => (
                <div key={batch.id} className={styles.alertRow}>
                  <div>
                    <span className={styles.tagFefo}>FEFO</span>{" "}
                    <strong>{batch.productName}</strong> • Lô{" "}
                    <code>{batch.batchNumber}</code>
                    <div className={styles.alertSub}>
                      Còn <strong>{batch.daysLeft} ngày</strong> hết hạn • Tồn:{" "}
                      <strong>{batch.quantityRemaining}</strong>{" "}
                      {batch.unitName}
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
                  Hiện chưa có mặt hàng nào chạm ngưỡng ROP hoặc cảnh báo cận
                  hạn.
                </div>
              )}
            </div>
          )}
        </div>

        <div className={styles.aiInsightCard}>
          <div className={styles.aiHeader}>
            <Sparkles size={18} />
            <span>AI Explain — Tóm tắt ngữ cảnh vận hành</span>
          </div>
          <div className={styles.aiBody}>
            {reorderSuggestions[0] ? (
              <p>{reorderSuggestions[0].aiExplain}</p>
            ) : (
              <p>
                Tồn kho các mặt hàng hiện nằm trong vùng an toàn. Hệ thống tiếp
                tục theo dõi biến động doanh số POS và hạn sử dụng từng lô.
              </p>
            )}
            {fefoAlerts[0] && <p>{fefoAlerts[0].aiExplain}</p>}
          </div>
          <button
            type="button"
            className={styles.linkBtn}
            onClick={() => navigate("/decision")}
          >
            Mở bảng duyệt đề xuất ROP <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};
