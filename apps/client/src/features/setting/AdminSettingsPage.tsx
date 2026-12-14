import React from "react";
import { useNavigate } from "react-router-dom";
import {
  Save,
  RotateCcw,
  ArrowLeft,
  Store,
  ShieldAlert,
  ShoppingBag,
  UserCheck,
} from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import {
  getDisplayUserName,
  getDisplayUserRole,
} from "@/features/auth/utils/userDisplay";
import { useAdminSettings } from "./hooks/useAdminSettings";
import styles from "./AdminSettingsPage.module.scss";

export const AdminSettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const adminName = getDisplayUserName(user, "Quản trị viên");
  const adminRole = getDisplayUserRole(user, "ADMIN");

  const {
    settings,
    updateField,
    saveSettings,
    resetDefaults,
    isSaving,
    savedNotice,
    validationError,
  } = useAdminSettings();

  return (
    <div className={styles.pageContainer}>
      {/* Header */}
      <div className={styles.headerCard}>
        <div className={styles.titleGroup}>
          <span className={styles.badge}>Cấu hình hệ thống</span>
          <h1>Cài Đặt Nhà Thuốc &amp; Quy Tắc Vận Hành</h1>
          <p>
            Quản trị bởi <strong>{adminName}</strong> ({adminRole}). Thiết lập
            thông tin cơ sở, ngưỡng cảnh báo tồn/FEFO và quy tắc bán lẻ tại
            quầy.
          </p>
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.btnSecondary}
            onClick={() => navigate("/dashboard")}
          >
            <ArrowLeft size={15} />
            <span>Tổng quan</span>
          </button>

          <button
            type="button"
            className={styles.btnGhost}
            onClick={resetDefaults}
          >
            <RotateCcw size={15} />
            <span>Mặc định</span>
          </button>

          <button
            type="button"
            className={styles.btnPrimary}
            onClick={saveSettings}
            disabled={isSaving}
          >
            <Save size={15} />
            <span>{isSaving ? "Đang lưu..." : "Lưu cấu hình"}</span>
          </button>
        </div>
      </div>

      {validationError ? (
        <div className={styles.errorBanner}>{validationError}</div>
      ) : null}

      {savedNotice ? (
        <div className={styles.successBanner}>{savedNotice}</div>
      ) : null}

      <div className={styles.sectionsGrid}>
        {/* Nhóm 1: Thông tin nhà thuốc & Ca trực */}
        <section className={styles.panelCard}>
          <div className={styles.panelHeader}>
            <div className={`${styles.panelIcon} ${styles.iconTeal}`}>
              <Store size={18} />
            </div>
            <div>
              <h2>Thông Tin Nhà Thuốc &amp; Ca Trực</h2>
              <p>
                Hiển thị trên chứng từ, giao diện điều hành và bàn làm việc ca
              </p>
            </div>
          </div>

          <div className={styles.formGrid}>
            <div className={styles.fieldGroup}>
              <label htmlFor="pharmacyName">Tên nhà thuốc</label>
              <input
                id="pharmacyName"
                type="text"
                className={styles.input}
                value={settings.pharmacyName}
                onChange={(e) => updateField("pharmacyName", e.target.value)}
                placeholder="VD: Nhà thuốc PharmAI"
              />
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="pharmacyPhone">Số điện thoại liên hệ</label>
              <input
                id="pharmacyPhone"
                type="text"
                className={styles.input}
                value={settings.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                placeholder="VD: 09xx xxx xxx"
              />
            </div>

            <div className={`${styles.fieldGroup} ${styles.fullSpan}`}>
              <label htmlFor="pharmacyAddress">Địa chỉ cơ sở</label>
              <input
                id="pharmacyAddress"
                type="text"
                className={styles.input}
                value={settings.address}
                onChange={(e) => updateField("address", e.target.value)}
                placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành"
              />
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="morningShift">Khung giờ ca sáng</label>
              <input
                id="morningShift"
                type="text"
                className={styles.input}
                value={settings.morningShift}
                onChange={(e) => updateField("morningShift", e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="afternoonShift">Khung giờ ca chiều</label>
              <input
                id="afternoonShift"
                type="text"
                className={styles.input}
                value={settings.afternoonShift}
                onChange={(e) => updateField("afternoonShift", e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="eveningShift">Khung giờ ca tối</label>
              <input
                id="eveningShift"
                type="text"
                className={styles.input}
                value={settings.eveningShift}
                onChange={(e) => updateField("eveningShift", e.target.value)}
              />
            </div>
          </div>
        </section>

        {/* Nhóm 2: Quy tắc kho & FEFO */}
        <section className={styles.panelCard}>
          <div className={styles.panelHeader}>
            <div className={`${styles.panelIcon} ${styles.iconAmber}`}>
              <ShieldAlert size={18} />
            </div>
            <div>
              <h2>Quy Tắc Kho, Ngưỡng Tồn &amp; FEFO</h2>
              <p>Kiểm soát cảnh báo lô cận hạn và mức tồn kho an toàn</p>
            </div>
          </div>

          <div className={styles.formGrid}>
            <div className={styles.fieldGroup}>
              <label htmlFor="nearExpiryAlertDays">
                Cảnh báo lô cận hạn (ngày)
              </label>
              <input
                id="nearExpiryAlertDays"
                type="number"
                min={1}
                max={3650}
                className={styles.input}
                value={settings.nearExpiryAlertDays}
                onChange={(e) =>
                  updateField("nearExpiryAlertDays", Number(e.target.value))
                }
              />
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="defaultSafetyStock">
                Ngưỡng tồn an toàn mặc định
              </label>
              <input
                id="defaultSafetyStock"
                type="number"
                min={0}
                className={styles.input}
                value={settings.defaultSafetyStock}
                onChange={(e) =>
                  updateField("defaultSafetyStock", Number(e.target.value))
                }
              />
            </div>
          </div>

          <div className={styles.toggleList}>
            <label className={styles.toggleRow}>
              <div>
                <strong>Tự động ưu tiên xuất theo FEFO</strong>
                <span>Ưu tiên lô còn hiệu lực có hạn dùng sớm nhất</span>
              </div>
              <input
                type="checkbox"
                checked={settings.autoFefoPriority}
                onChange={(e) =>
                  updateField("autoFefoPriority", e.target.checked)
                }
              />
            </label>

            <label className={styles.toggleRow}>
              <div>
                <strong>Chặn xuất bán lô đã hết hạn</strong>
                <span>Ngăn giao nhầm thuốc quá hạn sử dụng cho khách</span>
              </div>
              <input
                type="checkbox"
                checked={settings.blockExpiredBatchSale}
                onChange={(e) =>
                  updateField("blockExpiredBatchSale", e.target.checked)
                }
              />
            </label>
          </div>
        </section>

        {/* Nhóm 3: Quy tắc bán lẻ POS */}
        <section className={styles.panelCard}>
          <div className={styles.panelHeader}>
            <div className={`${styles.panelIcon} ${styles.iconBlue}`}>
              <ShoppingBag size={18} />
            </div>
            <div>
              <h2>Quy Tắc Bán Lẻ Tại Quầy (POS)</h2>
              <p>Chuẩn hóa thao tác dược sĩ khi tư vấn và lên đơn</p>
            </div>
          </div>

          <div className={styles.toggleList}>
            <label className={styles.toggleRow}>
              <div>
                <strong>Yêu cầu kiểm tra toa thuốc kê đơn (Rx)</strong>
                <span>Nhắc dược sĩ đối chiếu toa trước khi xuất thuốc Rx</span>
              </div>
              <input
                type="checkbox"
                checked={settings.requireRxPrescriptionCheck}
                onChange={(e) =>
                  updateField("requireRxPrescriptionCheck", e.target.checked)
                }
              />
            </label>

            <label className={styles.toggleRow}>
              <div>
                <strong>Gợi ý gắn hồ sơ khách hàng trên POS</strong>
                <span>Hỗ trợ lưu lịch sử mua và ghi chú tư vấn theo khách</span>
              </div>
              <input
                type="checkbox"
                checked={settings.promptCustomerOnPos}
                onChange={(e) =>
                  updateField("promptCustomerOnPos", e.target.checked)
                }
              />
            </label>
          </div>
        </section>

        {/* Nhóm 4: Phiên quản trị hiện tại */}
        <section className={styles.panelCard}>
          <div className={styles.panelHeader}>
            <div className={`${styles.panelIcon} ${styles.iconPurple}`}>
              <UserCheck size={18} />
            </div>
            <div>
              <h2>Phiên Quản Trị Hiện Tại</h2>
              <p>Thông tin tài khoản đang thao tác cấu hình</p>
            </div>
          </div>

          <div className={styles.metaBox}>
            <div className={styles.metaItem}>
              <span>Tài khoản</span>
              <strong>{adminName}</strong>
            </div>
            <div className={styles.metaItem}>
              <span>Vai trò</span>
              <strong>{adminRole}</strong>
            </div>
            <div className={styles.metaItem}>
              <span>Chuẩn FEFO</span>
              <strong>
                {settings.autoFefoPriority ? "Đang bật" : "Đang tắt"} (≤{" "}
                {settings.nearExpiryAlertDays} ngày)
              </strong>
            </div>
            <div className={styles.metaItem}>
              <span>Ngưỡng tồn mặc định</span>
              <strong>{settings.defaultSafetyStock} đơn vị cơ sở</strong>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
