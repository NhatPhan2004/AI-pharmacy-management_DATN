import React, { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  ShoppingCart,
  Building2,
  Users,
  Package,
  AlertTriangle,
  Clock,
  ShieldCheck,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { usePharmacyOverview } from "@/features/inventory/hooks/usePharmacyOverview";
import styles from "./StaffDashboardPage.module.scss";

export const StaffDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { products, metrics, loading, fetchOverview } = usePharmacyOverview();

  const alertItems = useMemo(() => {
    return products
      .filter((item) => {
        const qty = Number(item.totalQuantityBase ?? 0);
        const threshold = Number(item.safetyStockThreshold ?? 20);
        return (
          qty <= threshold ||
          item.status === "LOW_STOCK" ||
          item.status === "OUT_OF_STOCK" ||
          item.status === "NEAR_EXPIRY"
        );
      })
      .slice(0, 5);
  }, [products]);

  const lowOrOutCount = metrics.lowStockCount + metrics.outOfStockCount;
  const displayName = user?.fullName?.trim() || "Nhân viên bán hàng";

  return (
    <div className={styles.pageContainer}>
      <div className={styles.headerCard}>
        <div className={styles.titleGroup}>
          <span className={styles.roleTag}>Bàn làm việc quầy bán lẻ</span>
          <h1 className={styles.title}>Bàn làm việc Bán thuốc (Staff POS)</h1>
          <p className={styles.subtitle}>
            Xin chào, <strong>{displayName}</strong>. Theo dõi nhanh tồn kho,
            hạn dùng tại quầy, tra cứu khách hàng và xuất đơn FEFO.
          </p>
        </div>

        <div className={styles.quickActions}>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => void fetchOverview()}
            title="Làm mới dữ liệu"
          >
            <RefreshCw size={15} />
          </button>

          <button
            type="button"
            className={styles.btnPrimary}
            onClick={() => navigate("/pos")}
          >
            <ShoppingCart size={15} />
            <span>Tạo đơn POS</span>
          </button>

          <button
            type="button"
            className={styles.btnSecondary}
            onClick={() => navigate("/admin/pharmacy")}
          >
            <Building2 size={15} />
            <span>Tra cứu thuốc &amp; FEFO</span>
          </button>

          <button
            type="button"
            className={styles.btnSecondary}
            onClick={() => navigate("/customers")}
          >
            <Users size={15} />
            <span>Khách hàng</span>
          </button>
        </div>
      </div>

      <div className={styles.kpiGrid}>
        <button
          type="button"
          className={`${styles.kpiCard} ${styles.kpiTeal}`}
          onClick={() => navigate("/admin/pharmacy")}
        >
          <div className={styles.kpiHeaderTop}>
            <div className={styles.kpiIconBox}>
              <Package size={17} />
            </div>
            <span className={styles.kpiLabel}>DƯỢC PHẨM HOẠT ĐỘNG</span>
          </div>
          <div className={styles.kpiValue}>
            {loading ? "..." : `${metrics.totalProducts} mặt hàng`}
          </div>
          <div>
            <span className={styles.kpiPillTeal}>
              Sẵn sàng tra cứu &amp; bán tại quầy
            </span>
          </div>
        </button>

        <button
          type="button"
          className={`${styles.kpiCard} ${styles.kpiAmber}`}
          onClick={() => navigate("/admin/pharmacy")}
        >
          <div className={styles.kpiHeaderTop}>
            <div className={styles.kpiIconBox}>
              <AlertTriangle size={17} />
            </div>
            <span className={styles.kpiLabel}>SẮP HẾT / HẾT TỒN</span>
          </div>
          <div className={styles.kpiValue}>
            {loading ? "..." : `${lowOrOutCount} mặt hàng`}
          </div>
          <div>
            <span className={styles.kpiPillAmber}>
              {metrics.outOfStockCount} hết hàng • {metrics.lowStockCount} sắp
              hết
            </span>
          </div>
        </button>

        <button
          type="button"
          className={`${styles.kpiCard} ${styles.kpiRed}`}
          onClick={() => navigate("/admin/pharmacy")}
        >
          <div className={styles.kpiHeaderTop}>
            <div className={styles.kpiIconBox}>
              <Clock size={17} />
            </div>
            <span className={styles.kpiLabel}>LÔ CẬN / ĐÃ HẾT HẠN</span>
          </div>
          <div className={styles.kpiValue}>
            {loading ? "..." : `${metrics.nearExpiryCount} lô FEFO`}
          </div>
          <div>
            <span className={styles.kpiPillRed}>
              Ưu tiên kiểm tra FEFO trước khi bán
            </span>
          </div>
        </button>
      </div>

      <div className={styles.mainSplitGrid}>
        <div className={styles.panelCard}>
          <div className={styles.panelHeader}>
            <div>
              <h2>Mặt Hàng Cần Chú Ý Trong Ca</h2>
              <p className={styles.panelSub}>
                Thuốc chạm ngưỡng tồn kho hoặc có cảnh báo lô / hạn dùng
              </p>
            </div>
            <button
              type="button"
              className={styles.linkBtn}
              onClick={() => navigate("/admin/pharmacy")}
            >
              <span>Danh mục thuốc</span>
              <ArrowRight size={13} className={styles.inlineIcon} />
            </button>
          </div>

          {loading ? (
            <div className={styles.emptyText}>Đang đồng bộ dữ liệu quầy...</div>
          ) : alertItems.length === 0 ? (
            <div className={styles.emptyText}>
              Tất cả mặt hàng đang ở mức tồn kho an toàn.
            </div>
          ) : (
            <table className={styles.dataTable}>
              <thead>
                <tr>
                  <th>Tên thuốc / Sản phẩm</th>
                  <th>Mã SKU</th>
                  <th>Danh mục</th>
                  <th>Tồn kho</th>
                </tr>
              </thead>
              <tbody>
                {alertItems.map((item) => {
                  const qty = Number(item.totalQuantityBase ?? 0);
                  const isOut = qty <= 0;
                  return (
                    <tr key={item.id}>
                      <td className={styles.prodTitle}>{item.name}</td>
                      <td className={styles.monoCode}>{item.sku}</td>
                      <td>{item.categoryName || "Chung"}</td>
                      <td>
                        <span
                          className={isOut ? styles.badgeOut : styles.badgeLow}
                        >
                          {qty.toLocaleString("vi-VN")} {item.baseUnitName}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className={styles.panelCard}>
          <div className={styles.panelHeader}>
            <div>
              <h2>
                <ShieldCheck size={16} className={styles.inlineIcon} />{" "}
                Checklist Thao Tác Tại Quầy
              </h2>
              <p className={styles.panelSub}>
                Quy trình chuẩn khi tư vấn và xuất hóa đơn POS
              </p>
            </div>
          </div>

          <div className={styles.guideList}>
            <div className={styles.guideCard}>
              <strong>Thuốc kê đơn (Rx)</strong>
              <p>
                Đối chiếu thông tin đơn thuốc và xác nhận kiểm tra toa trước khi
                xuất bán trên màn hình POS.
              </p>
            </div>

            <div className={styles.guideCard}>
              <strong>Ưu tiên xuất lô FEFO</strong>
              <p>
                Hệ thống tự trừ theo lô còn hạn có ngày hết hạn sớm nhất; mở chi
                tiết lô tại Quản lý nhà thuốc khi khách cần kiểm tra date.
              </p>
            </div>

            <div className={styles.guideCard}>
              <strong>Gắn hồ sơ khách hàng</strong>
              <p>
                Tìm SĐT hoặc tên khách trên giỏ hàng POS hoặc thêm nhanh khách
                mới để lưu lịch sử mua và ghi chú tư vấn.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
