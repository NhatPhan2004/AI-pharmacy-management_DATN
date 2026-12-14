import React from "react";
import { useNavigate } from "react-router-dom";
import {
  FileSpreadsheet,
  RefreshCw,
  ArrowLeft,
  TrendingUp,
  Boxes,
  AlertTriangle,
  Clock,
} from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { getDisplayUserName } from "@/features/auth/utils/userDisplay";
import {
  useAdminReports,
  type ReportRangeKey,
  type ReportCategoryFilter,
} from "./hooks/useAdminReports";
import styles from "./AdminReportsPage.module.scss";

const RANGE_OPTIONS: { key: ReportRangeKey; label: string }[] = [
  { key: "7d", label: "7 ngày" },
  { key: "30d", label: "30 ngày" },
  { key: "month", label: "Tháng này" },
  { key: "all", label: "Tất cả" },
];

export const AdminReportsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const displayName = getDisplayUserName(user, "Quản trị viên");

  const {
    rangeKey,
    setRangeKey,
    categoryFilter,
    setCategoryFilter,
    activeTab,
    setActiveTab,
    isLoading,
    error,
    refresh,
    periodImportValue,
    periodOrdersCount,
    totalCapital,
    activeBatchCount,
    lowOrOutCount,
    outOfStockCount,
    atRiskBatchCount,
    atRiskCapital,
    filteredOrders,
    fefoRows,
    alertRows,
    supplierSummary,
    exportCsv,
  } = useAdminReports();

  return (
    <div className={styles.pageContainer}>
      {/* Header & Bộ lọc */}
      <div className={styles.headerCard}>
        <div className={styles.titleGroup}>
          <span className={styles.badge}>Báo cáo &amp; Đối soát quản trị</span>
          <h1>Báo Cáo Tổng Hợp Nhà Thuốc</h1>
          <p>
            Người xuất báo cáo: <strong>{displayName}</strong>. Theo dõi giá trị
            nhập kho, vốn tồn, lô FEFO cận hạn và mặt hàng cần bổ sung.
          </p>
        </div>

        <div className={styles.toolbar}>
          <div className={styles.rangeGroup}>
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={`${styles.rangeBtn} ${
                  rangeKey === opt.key ? styles.rangeActive : ""
                }`}
                onClick={() => setRangeKey(opt.key)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Lọc nhóm sản phẩm"
            className={styles.selectBox}
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as ReportCategoryFilter)
            }
          >
            <option value="ALL">Tất cả danh mục</option>
            <option value="MEDICINE">Thuốc</option>
            <option value="COSMETIC">Dược mỹ phẩm</option>
          </select>

          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => void refresh()}
            title="Làm mới báo cáo"
          >
            <RefreshCw size={15} />
          </button>

          <button
            type="button"
            className={styles.btnPrimary}
            onClick={exportCsv}
          >
            <FileSpreadsheet size={15} />
            <span>Xuất CSV</span>
          </button>

          <button
            type="button"
            className={styles.btnSecondary}
            onClick={() => navigate("/dashboard")}
          >
            <ArrowLeft size={15} />
            <span>Tổng quan</span>
          </button>
        </div>
      </div>

      {error ? <div className={styles.errorBanner}>{error}</div> : null}

      {/* 4 thẻ KPI */}
      <div className={styles.kpiGrid}>
        <div className={`${styles.kpiCard} ${styles.kpiTeal}`}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiIcon}>
              <TrendingUp size={17} />
            </span>
            <span className={styles.kpiLabel}>NHẬP KHO TRONG KỲ</span>
          </div>
          <div className={styles.kpiValue}>
            {isLoading
              ? "..."
              : `${periodImportValue.toLocaleString("vi-VN")} đ`}
          </div>
          <span className={styles.kpiPillTeal}>
            {periodOrdersCount} chứng từ nhập kho
          </span>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiBlue}`}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiIcon}>
              <Boxes size={17} />
            </span>
            <span className={styles.kpiLabel}>GIÁ TRỊ VỐN TỒN KHO</span>
          </div>
          <div className={styles.kpiValue}>
            {isLoading ? "..." : `${totalCapital.toLocaleString("vi-VN")} đ`}
          </div>
          <span className={styles.kpiPillBlue}>
            {activeBatchCount} lô hàng đang còn tồn
          </span>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiAmber}`}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiIcon}>
              <AlertTriangle size={17} />
            </span>
            <span className={styles.kpiLabel}>HẾT / DƯỚI NGƯỠNG TỒN</span>
          </div>
          <div className={styles.kpiValue}>
            {isLoading ? "..." : `${lowOrOutCount} mặt hàng`}
          </div>
          <span className={styles.kpiPillAmber}>
            {outOfStockCount} hết hàng •{" "}
            {Math.max(0, lowOrOutCount - outOfStockCount)} dưới ngưỡng
          </span>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiRed}`}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiIcon}>
              <Clock size={17} />
            </span>
            <span className={styles.kpiLabel}>LÔ CẬN / QUÁ HẠN FEFO</span>
          </div>
          <div className={styles.kpiValue}>
            {isLoading ? "..." : `${atRiskBatchCount} lô lưu ý`}
          </div>
          <span className={styles.kpiPillRed}>
            {atRiskCapital > 0
              ? `Vốn cần xử lý: ${atRiskCapital.toLocaleString("vi-VN")} đ`
              : "Không có lô rủi ro hạn dùng"}
          </span>
        </div>
      </div>

      {/* Phân tích theo nhà cung cấp */}
      <div className={styles.panelCard}>
        <div className={styles.panelHeader}>
          <div>
            <h2>Tỷ Trọng Nhập Hàng Theo Nhà Cung Cấp</h2>
            <p className={styles.panelSub}>Tổng hợp theo kỳ lọc hiện tại</p>
          </div>
        </div>

        {supplierSummary.length === 0 ? (
          <div className={styles.emptyBox}>
            Chưa có dữ liệu chứng từ nhập kho trong kỳ đã chọn.
          </div>
        ) : (
          <div className={styles.supplierList}>
            {supplierSummary.map((item) => (
              <div key={item.supplierName} className={styles.supplierRow}>
                <div className={styles.supplierInfo}>
                  <span
                    className={styles.colorDot}
                    style={{ backgroundColor: item.color }}
                  />
                  <div>
                    <div className={styles.supplierName}>
                      {item.supplierName}
                    </div>
                    <div className={styles.supplierMeta}>
                      {item.orderCount} phiếu nhập • {item.percentage}%
                    </div>
                  </div>
                </div>
                <div className={styles.barTrack}>
                  <div
                    className={styles.barFill}
                    style={{
                      inlineSize: `${Math.max(item.percentage, 4)}%`,
                      backgroundColor: item.color,
                    }}
                  />
                </div>
                <strong className={styles.supplierCost}>
                  {item.totalCost.toLocaleString("vi-VN")} đ
                </strong>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bảng chi tiết theo tab */}
      <div className={styles.panelCard}>
        <div className={styles.panelHeader}>
          <div className={styles.tabGroup}>
            <button
              type="button"
              className={`${styles.tabBtn} ${
                activeTab === "orders" ? styles.tabActive : ""
              }`}
              onClick={() => setActiveTab("orders")}
            >
              Chứng từ nhập kho ({filteredOrders.length})
            </button>
            <button
              type="button"
              className={`${styles.tabBtn} ${
                activeTab === "fefo" ? styles.tabActive : ""
              }`}
              onClick={() => setActiveTab("fefo")}
            >
              Lô hàng &amp; FEFO ({fefoRows.length})
            </button>
            <button
              type="button"
              className={`${styles.tabBtn} ${
                activeTab === "alerts" ? styles.tabActive : ""
              }`}
              onClick={() => setActiveTab("alerts")}
            >
              Cảnh báo tồn / hạn ({alertRows.length})
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className={styles.emptyBox}>
            Đang tổng hợp dữ liệu báo cáo...
          </div>
        ) : activeTab === "orders" ? (
          filteredOrders.length === 0 ? (
            <div className={styles.emptyBox}>
              Không có chứng từ nhập kho nào trong khoảng thời gian này.
            </div>
          ) : (
            <table className={styles.dataTable}>
              <thead>
                <tr>
                  <th>Mã chứng từ</th>
                  <th>Nhà cung cấp</th>
                  <th>Số lô</th>
                  <th>Tổng tiền</th>
                  <th>Ngày nhập</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((po) => (
                  <tr key={po.id}>
                    <td className={styles.monoCode}>{po.poCode}</td>
                    <td className={styles.boldCell}>{po.supplierName}</td>
                    <td>{po.itemCount} lô</td>
                    <td className={styles.amountCell}>
                      {Number(po.totalCost || 0).toLocaleString("vi-VN")} đ
                    </td>
                    <td>
                      {new Date(po.createdAt).toLocaleDateString("vi-VN")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : activeTab === "fefo" ? (
          fefoRows.length === 0 ? (
            <div className={styles.emptyBox}>
              Không có lô hàng tồn kho nào khớp bộ lọc.
            </div>
          ) : (
            <table className={styles.dataTable}>
              <thead>
                <tr>
                  <th>Sản phẩm</th>
                  <th>Số lô</th>
                  <th>Hạn dùng</th>
                  <th>Tồn lô</th>
                  <th>Giá trị vốn</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {fefoRows.map((row) => (
                  <tr key={row.id}>
                    <td className={styles.boldCell}>{row.productName}</td>
                    <td className={styles.monoCode}>{row.batchNumber}</td>
                    <td>{row.expiryDateText}</td>
                    <td>
                      {row.quantityRemaining.toLocaleString("vi-VN")}{" "}
                      {row.baseUnit}
                    </td>
                    <td>{row.capitalValue.toLocaleString("vi-VN")} đ</td>
                    <td>
                      <span
                        className={`${styles.statusBadge} ${
                          row.riskLevel === "EXPIRED" ||
                          row.riskLevel === "CRITICAL_30"
                            ? styles.badgeDanger
                            : row.riskLevel === "NEAR_90"
                              ? styles.badgeWarn
                              : styles.badgeSafe
                        }`}
                      >
                        {row.riskLabel}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : alertRows.length === 0 ? (
          <div className={styles.emptyBox}>
            Tất cả sản phẩm đều đang ở trạng thái an toàn.
          </div>
        ) : (
          <table className={styles.dataTable}>
            <thead>
              <tr>
                <th>Sản phẩm</th>
                <th>SKU</th>
                <th>Danh mục</th>
                <th>Tồn kho</th>
                <th>Ngưỡng</th>
                <th>Cảnh báo</th>
              </tr>
            </thead>
            <tbody>
              {alertRows.map((item) => (
                <tr key={item.id}>
                  <td className={styles.boldCell}>{item.name}</td>
                  <td className={styles.monoCode}>{item.sku}</td>
                  <td>{item.categoryName}</td>
                  <td>
                    {item.stockQty.toLocaleString("vi-VN")} {item.baseUnitName}
                  </td>
                  <td>
                    {item.threshold.toLocaleString("vi-VN")} {item.baseUnitName}
                  </td>
                  <td>
                    <span
                      className={`${styles.statusBadge} ${
                        item.status === "OUT_OF_STOCK"
                          ? styles.badgeDanger
                          : styles.badgeWarn
                      }`}
                    >
                      {item.statusLabel}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
