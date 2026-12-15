import React from "react";
import {
  BrainCircuit,
  RefreshCw,
  Sparkles,
  SlidersHorizontal,
} from "lucide-react";
import {
  useAdminAiAnalytics,
  type ForecastModelCode,
} from "./hooks/useAdminAiAnalytics";
import styles from "./AdminAiAnalyticsPage.module.scss";

const MODEL_CODES: ForecastModelCode[] = ["SMA", "WMA", "SES", "DES"];

export const AdminAiAnalyticsPage: React.FC = () => {
  const {
    loading,
    errorMsg,
    productsCount,
    ordersCount,
    lowStockCount,
    totalRevenue,
    avgOrderAmount,
    projectedRevenue,
    selectedModel,
    setSelectedModel,
    horizonDays,
    setHorizonDays,
    modelBenchmarks,
    activeModel,
    adminAiSummary,
    refreshAnalytics,
  } = useAdminAiAnalytics();

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <span className={styles.badge}>AI Engine & Giám sát mô hình</span>
          <h1 className={styles.title}>Phân Tích AI & Đánh Giá Dự Báo</h1>
          <p className={styles.subtitle}>
            Theo dõi sai số mô hình chuỗi thời gian (SMA, WMA, SES, DES), cấu
            hình chu kỳ dự báo và diễn giải quản trị cấp hệ thống
          </p>
        </div>

        <button
          type="button"
          className={styles.refreshBtn}
          onClick={() => void refreshAnalytics()}
          disabled={loading}
        >
          <RefreshCw size={15} />
          {loading ? "Đang cập nhật..." : "Cập nhật phân tích"}
        </button>
      </div>

      {errorMsg && <div className={styles.errorBox}>{errorMsg}</div>}

      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <span>DOANH THU POS TÍCH LŨY</span>
          <strong>{totalRevenue.toLocaleString("vi-VN")} đ</strong>
          <small>
            {ordersCount} hóa đơn • Trung bình{" "}
            {avgOrderAmount.toLocaleString("vi-VN")} đ/đơn
          </small>
        </div>

        <div className={styles.kpiCard}>
          <span>DỰ BÁO DOANH THU ({horizonDays} NGÀY)</span>
          <strong>{projectedRevenue.toLocaleString("vi-VN")} đ</strong>
          <small>
            Mô hình {activeModel.code} (MAE: {activeModel.mae})
          </small>
        </div>

        <div className={styles.kpiCard}>
          <span>RỦI RO TỒN KHO DANH MỤC</span>
          <strong>
            {lowStockCount} / {productsCount} mặt hàng
          </strong>
          <small>Đang ở mức chạm hoặc dưới ngưỡng an toàn</small>
        </div>
      </div>

      <div className={styles.gridTwo}>
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <SlidersHorizontal size={17} />
            <h2>Cấu Hình Tham Số Dự Báo</h2>
          </div>

          <div className={styles.fieldGroup}>
            <label>Mô hình chuỗi thời gian ưu tiên</label>
            <div className={styles.chipRow}>
              {MODEL_CODES.map((code) => (
                <button
                  key={code}
                  type="button"
                  className={`${styles.modelChip} ${selectedModel === code ? styles.modelChipActive : ""}`}
                  onClick={() => setSelectedModel(code)}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="adminHorizonSelect">Khung thời gian dự báo</label>
            <select
              id="adminHorizonSelect"
              value={horizonDays}
              onChange={(e) => setHorizonDays(Number(e.target.value))}
            >
              <option value={7}>7 ngày tới</option>
              <option value={14}>14 ngày tới</option>
              <option value={30}>30 ngày tới</option>
            </select>
          </div>
        </div>

        <div className={styles.aiCard}>
          <div className={styles.aiHeader}>
            <Sparkles size={18} />
            <h2>AI Explain — Tổng Quan Hệ Thống (Admin)</h2>
          </div>
          <p className={styles.aiContent}>
            {loading ? "Đang tổng hợp dữ liệu phân tích..." : adminAiSummary}
          </p>
          <div className={styles.aiNote}>
            Mô hình đang chọn: <strong>{activeModel.name}</strong> —{" "}
            {activeModel.description}
          </div>
        </div>
      </div>

      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <BrainCircuit size={17} />
          <h2>So Sánh Sai Số Thực Nghiệm Các Mô Hình Chuỗi Thời Gian</h2>
        </div>

        <table className={styles.table}>
          <thead>
            <tr>
              <th>Mô hình</th>
              <th>Đặc điểm áp dụng</th>
              <th>MAE</th>
              <th>RMSE</th>
            </tr>
          </thead>
          <tbody>
            {modelBenchmarks.map((row) => (
              <tr
                key={row.code}
                className={selectedModel === row.code ? styles.selectedRow : ""}
                onClick={() => setSelectedModel(row.code)}
              >
                <td>
                  <strong>{row.code}</strong> — {row.name}
                </td>
                <td>{row.description}</td>
                <td>{row.mae}</td>
                <td>{row.rmse}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
