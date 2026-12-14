import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ShoppingCart,
  Building2,
  Users,
  AlertTriangle,
  Clock,
  ShieldCheck,
  ArrowRight,
  RefreshCw,
  CheckCircle2,
  UserCheck,
  Layers,
  UserPlus,
} from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { getDisplayUserName } from "@/features/auth/utils/userDisplay";
import { usePharmacyOverview } from "@/features/inventory/hooks/usePharmacyOverview";
import styles from "./StaffDashboardPage.module.scss";
import { getStoredPharmacySettings } from "../../../setting/hooks/useAdminSettings";

function getCurrentShiftLabel(): string {
  const s = getStoredPharmacySettings();
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 13) return `Ca sáng (${s.morningShift})`;
  if (hour >= 13 && hour < 18) return `Ca chiều (${s.afternoonShift})`;
  return `Ca tối (${s.eveningShift})`;
}

async function fetchCustomersCountFromApi(): Promise<number | null> {
  try {
    const token =
      localStorage.getItem("accessToken") ||
      localStorage.getItem("token") ||
      "";
    const headers: Record<string, string> = {};
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch("/api/customers", { headers });
    if (!res.ok) return null;

    const payload = (await res.json()) as unknown;
    const raw =
      payload && typeof payload === "object" && "data" in payload
        ? (payload as { data?: unknown }).data
        : payload;

    if (Array.isArray(raw)) return raw.length;
    if (raw && typeof raw === "object" && "items" in raw) {
      const obj = raw as { total?: unknown; items?: unknown[] };
      if (typeof obj.total === "number") return obj.total;
      if (Array.isArray(obj.items)) return obj.items.length;
    }
    return 0;
  } catch {
    return null;
  }
}

export const StaffDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { products, metrics, loading, fetchOverview } = usePharmacyOverview();

  const [customerCount, setCustomerCount] = useState<number | null>(null);
  const [loadingCustomers, setLoadingCustomers] = useState<boolean>(true);

  useEffect(() => {
    let active = true;

    Promise.resolve().then(async () => {
      if (!active) return;
      setLoadingCustomers(true);
      const count = await fetchCustomersCountFromApi();
      if (!active) return;
      setCustomerCount(count);
      setLoadingCustomers(false);
    });

    return () => {
      active = false;
    };
  }, []);

  const handleRefreshAll = () => {
    void fetchOverview();
    setLoadingCustomers(true);
    void fetchCustomersCountFromApi().then((count) => {
      setCustomerCount(count);
      setLoadingCustomers(false);
    });
  };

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
      .slice(0, 6);
  }, [products]);

  const inStockProductsCount = useMemo(() => {
    return products.filter((item) => Number(item.totalQuantityBase ?? 0) > 0)
      .length;
  }, [products]);

  const lowOrOutCount = metrics.lowStockCount + metrics.outOfStockCount;
  const displayName = getDisplayUserName(user, "Dược sĩ quầy bán");
  const shiftLabel = useMemo(() => getCurrentShiftLabel(), []);

  return (
    <div className={styles.pageContainer}>
      <div className={styles.headerCard}>
        <div className={styles.titleGroup}>
          <div className={styles.badgeRow}>
            <span className={styles.roleTag}>Quầy bán lẻ (Staff)</span>
            <span className={styles.shiftTag}>{shiftLabel}</span>
          </div>
          <h1 className={styles.title}>Xin chào, {displayName}</h1>
          <p className={styles.subtitle}>
            Bàn làm việc đầu ca: sẵn sàng lên đơn xuất lô FEFO, kiểm tra thuốc
            sắp hết tồn / cận hạn và tra cứu hồ sơ khách hàng.
          </p>
        </div>

        <div className={styles.quickActions}>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={handleRefreshAll}
            title="Làm mới dữ liệu ca trực"
          >
            <RefreshCw size={15} />
          </button>

          <button
            type="button"
            className={styles.btnPrimary}
            onClick={() => navigate("/pos")}
          >
            <ShoppingCart size={15} />
            <span>Bán hàng (POS)</span>
          </button>

          <button
            type="button"
            className={styles.btnSecondary}
            onClick={() => navigate("/admin/pharmacy")}
          >
            <Building2 size={15} />
            <span>Tra cứu thuốc &amp; lô FEFO</span>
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
          onClick={() => navigate("/pos")}
        >
          <div className={styles.kpiHeaderTop}>
            <div className={styles.kpiIconBox}>
              <CheckCircle2 size={17} />
            </div>
            <span className={styles.kpiLabel}>SẴN SÀNG XUẤT ĐƠN</span>
          </div>
          <div className={styles.kpiValue}>
            {loading
              ? "..."
              : `${inStockProductsCount}/${metrics.totalProducts} Sản phẩm`}
          </div>
          <div>
            <span className={styles.kpiPillTeal}>Tự động chọn lô cận hạn</span>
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
            <span className={styles.kpiLabel}>THUỐC DƯỚI NGƯỠNG</span>
          </div>
          <div className={styles.kpiValue}>
            {loading ? "..." : `${lowOrOutCount} Mặt hàng`}
          </div>
          <div>
            <span className={styles.kpiPillAmber}>
              {metrics.outOfStockCount} hết hàng • {metrics.lowStockCount} dưới
              ngưỡng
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
            <span className={styles.kpiLabel}>LÔ CẬN HẠN / HẾT HẠN</span>
          </div>
          <div className={styles.kpiValue}>
            {loading ? "..." : `${metrics.nearExpiryCount} Lô lưu ý`}
          </div>
          <div>
            <span className={styles.kpiPillRed}>
              Kiểm tra kỹ date trước khi bán
            </span>
          </div>
        </button>

        <button
          type="button"
          className={`${styles.kpiCard} ${styles.kpiBlue}`}
          onClick={() => navigate("/customers")}
        >
          <div className={styles.kpiHeaderTop}>
            <div className={styles.kpiIconBox}>
              <UserCheck size={17} />
            </div>
            <span className={styles.kpiLabel}>KHÁCH HÀNG THÂN THIẾT</span>
          </div>
          <div className={styles.kpiValue}>
            {loadingCustomers
              ? "..."
              : customerCount !== null
                ? `${customerCount} khách`
                : "Tra cứu nhanh"}
          </div>
          <div>
            <span className={styles.kpiPillBlue}>
              Lịch sử mua &amp; ghi chú tư vấn
            </span>
          </div>
        </button>
      </div>

      <div className={styles.mainSplitGrid}>
        <div className={styles.panelCard}>
          <div className={styles.panelHeader}>
            <div>
              <h2>Cảnh Báo Tồn Kho &amp; Hạn Dùng Trong Ca</h2>
              <p className={styles.panelSub}>
                Các thuốc sắp hết hàng hoặc có lô cận hạn cần lưu ý khi tư vấn
              </p>
            </div>
            <button
              type="button"
              className={styles.linkBtn}
              onClick={() => navigate("/admin/pharmacy")}
            >
              <span>Soi lô FEFO</span>
              <ArrowRight size={13} className={styles.inlineIcon} />
            </button>
          </div>

          {loading ? (
            <div className={styles.emptyText}>Đang đồng bộ dữ liệu quầy...</div>
          ) : alertItems.length === 0 ? (
            <div className={styles.emptyText}>
              Hiện chưa có thuốc nào chạm ngưỡng tồn thấp hoặc cận hạn.
            </div>
          ) : (
            <table className={styles.dataTable}>
              <thead>
                <tr>
                  <th>Tên thuốc / Sản phẩm</th>
                  <th>Mã SKU</th>
                  <th>Danh mục</th>
                  <th>Tồn khả dụng</th>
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
                <ShieldCheck size={16} className={styles.inlineIcon} /> Nhắc Nhở
                Quy Trình Bán Hàng
              </h2>
              <p className={styles.panelSub}>
                Đảm bảo an toàn dược lý và chính xác tồn kho cuối ca
              </p>
            </div>
          </div>

          <div className={styles.guideList}>
            <div className={styles.guideCard}>
              <strong>1. Kiểm tra toa khi xuất thuốc kê đơn (Rx)</strong>
              <p>
                Đối chiếu thông tin đơn thuốc, thông tin bác sĩ/cơ sở khám và
                bật xác nhận kiểm tra toa trên POS trước khi thanh toán.
              </p>
            </div>

            <div className={styles.guideCard}>
              <strong>2. Không xuất lô hết hạn — Ưu tiên FEFO</strong>
              <p>
                Hệ thống tự trừ theo lô còn hạn có ngày hết hạn sớm nhất; đối
                chiếu số lô thực tế trên vỏ hộp trước khi giao cho khách.
              </p>
            </div>

            <div className={styles.guideCard}>
              <strong>3. Chọn đúng khách hàng khi khách quay lại</strong>
              <p>
                Tìm theo SĐT/tên khách trên POS để xem tiền sử dị ứng/đơn cũ,
                hoặc tạo hồ sơ mới nếu khách mua lần đầu.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className={styles.shortcutSection}>
        <div className={styles.shortcutHeader}>
          <h2>Lối Tắt Nghiệp Vụ Tại Quầy</h2>
          <span>
            Truy cập nhanh các chức năng được cấp quyền cho {displayName}
          </span>
        </div>

        <div className={styles.shortcutGrid}>
          <button
            type="button"
            className={styles.shortcutCard}
            onClick={() => navigate("/pos")}
          >
            <div className={`${styles.shortcutIcon} ${styles.shortcutTeal}`}>
              <ShoppingCart size={20} />
            </div>
            <div className={styles.shortcutBody}>
              <strong>Bán hàng (POS)</strong>
              <p>Lên đơn nhanh, quét thuốc và tự động trừ tồn theo lô FEFO.</p>
            </div>
            <ArrowRight size={16} className={styles.shortcutArrow} />
          </button>

          <button
            type="button"
            className={styles.shortcutCard}
            onClick={() => navigate("/admin/pharmacy")}
          >
            <div className={`${styles.shortcutIcon} ${styles.shortcutAmber}`}>
              <Layers size={20} />
            </div>
            <div className={styles.shortcutBody}>
              <strong>Quản lý nhà thuốc (Tra cứu)</strong>
              <p>
                Soi chi tiết từng lô hạn dùng, giá bán lẻ và hệ số quy đổi đơn
                vị (Hộp / Vỉ / Viên).
              </p>
            </div>
            <ArrowRight size={16} className={styles.shortcutArrow} />
          </button>

          <button
            type="button"
            className={styles.shortcutCard}
            onClick={() => navigate("/customers")}
          >
            <div className={`${styles.shortcutIcon} ${styles.shortcutBlue}`}>
              <UserPlus size={20} />
            </div>
            <div className={styles.shortcutBody}>
              <strong>Khách hàng</strong>
              <p>
                Tra cứu lịch sử mua thuốc, ghi chú dị ứng hoặc thêm nhanh khách
                hàng mới.
              </p>
            </div>
            <ArrowRight size={16} className={styles.shortcutArrow} />
          </button>
        </div>
      </div>
    </div>
  );
};
