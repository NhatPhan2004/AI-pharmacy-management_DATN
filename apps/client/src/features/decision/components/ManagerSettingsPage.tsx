import React, { useState } from "react";
import {
  SlidersHorizontal,
  RotateCcw,
  Save,
  CheckCircle2,
  UserCog,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import {
  DEFAULT_MANAGER_SETTINGS,
  ManagerSettingsConfig,
  readManagerSettings,
  writeManagerSettings,
} from "../hooks/useManagerSettings";
import styles from "./ManagerSettingsPage.module.scss";

export const ManagerSettingsPage: React.FC = () => {
  const { user } = useAuth();
  const [form, setForm] = useState<ManagerSettingsConfig>(() =>
    readManagerSettings(),
  );
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized: ManagerSettingsConfig = {
      leadTimeDays: Math.max(1, Math.min(60, Number(form.leadTimeDays) || 3)),
      forecastCycleDays: Math.max(
        1,
        Math.min(90, Number(form.forecastCycleDays) || 14),
      ),
      nearExpiryDays: Math.max(
        7,
        Math.min(365, Number(form.nearExpiryDays) || 90),
      ),
      autoHighlightCritical: Boolean(form.autoHighlightCritical),
    };
    setForm(normalized);
    writeManagerSettings(normalized);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleReset = () => {
    setForm(DEFAULT_MANAGER_SETTINGS);
    writeManagerSettings(DEFAULT_MANAGER_SETTINGS);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className={styles.container}>
      <div className={styles.headerCard}>
        <div>
          <span className={styles.badge}>
            Cấu hình vận hành & Hỗ trợ quyết định
          </span>
          <h1 className={styles.title}>Cài đặt Quản lý cửa hàng (Manager)</h1>
          <p className={styles.subtitle}>
            Thiết lập tham số tính điểm đặt hàng lại (ROP), chu kỳ dự trù tồn
            kho, ngưỡng cảnh báo lô cận hạn FEFO và kiểm tra thông tin tài
            khoản.
          </p>
        </div>
      </div>

      {savedNotice && (
        <div className={styles.successBanner}>
          <CheckCircle2 size={17} />
          <span>Đã lưu cấu hình vận hành của Manager.</span>
        </div>
      )}

      <div className={styles.gridLayout}>
        <form className={styles.panelCard} onSubmit={handleSave}>
          <div className={styles.panelHeader}>
            <SlidersHorizontal size={18} />
            <div>
              <h2>Tham số ROP & Cảnh báo FEFO</h2>
              <p>
                Áp dụng cho luồng hỗ trợ quyết định nhập hàng và theo dõi lô
              </p>
            </div>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="leadTimeDays">
              Thời gian giao hàng mặc định — Lead Time (ngày)
            </label>
            <input
              id="leadTimeDays"
              type="number"
              min={1}
              max={60}
              value={form.leadTimeDays}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  leadTimeDays: Number(e.target.value),
                }))
              }
            />
            <small>
              Dùng trong công thức ROP: Nhu cầu/ngày × Lead Time + Tồn kho an
              toàn.
            </small>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="forecastCycleDays">
              Chu kỳ dự trù số lượng gợi ý nhập (ngày)
            </label>
            <input
              id="forecastCycleDays"
              type="number"
              min={1}
              max={90}
              value={form.forecastCycleDays}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  forecastCycleDays: Number(e.target.value),
                }))
              }
            />
            <small>
              Mặc định 14 ngày để tính lượng tồn mục tiêu khi gợi ý nhập bổ
              sung.
            </small>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="nearExpiryDays">
              Ngưỡng theo dõi lô cận hạn FEFO (ngày)
            </label>
            <input
              id="nearExpiryDays"
              type="number"
              min={7}
              max={365}
              value={form.nearExpiryDays}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  nearExpiryDays: Number(e.target.value),
                }))
              }
            />
            <small>
              Các lô có hạn sử dụng trong khoảng ngày này sẽ được đưa vào danh
              sách ưu tiên xuất trước.
            </small>
          </div>

          <label className={styles.checkboxRow}>
            <input
              type="checkbox"
              checked={form.autoHighlightCritical}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  autoHighlightCritical: e.target.checked,
                }))
              }
            />
            <span>
              Tự động gắn mức ưu tiên cao cho mặt hàng có tồn kho dưới ngưỡng an
              toàn
            </span>
          </label>

          <div className={styles.actions}>
            <button type="submit" className={styles.primaryBtn}>
              <Save size={16} />
              Lưu cấu hình
            </button>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={handleReset}
            >
              <RotateCcw size={15} />
              Khôi phục mặc định
            </button>
          </div>
        </form>

        <div className={styles.sideColumn}>
          <div className={styles.panelCard}>
            <div className={styles.panelHeader}>
              <UserCog size={18} />
              <div>
                <h2>Thông tin tài khoản</h2>
                <p>Phiên làm việc hiện tại trên PharmAI</p>
              </div>
            </div>

            <div className={styles.infoList}>
              <div className={styles.infoRow}>
                <span>Họ và tên</span>
                <strong>{user?.fullName || "Phan Như Nhật"}</strong>
              </div>
              <div className={styles.infoRow}>
                <span>Vai trò</span>
                <strong>Quản lý cửa hàng (MANAGER)</strong>
              </div>
            </div>
          </div>

          <div className={styles.noteCard}>
            <div className={styles.noteTitle}>
              <ShieldCheck size={17} />
              <span>Ghi chú kiến trúc bản hiện tại & Final</span>
            </div>
            <p>
              Hiện tại cấu hình được lưu trên trình duyệt để phục vụ demo nhanh.
              Ở bản Final, các tham số ROP/FEFO sẽ đồng bộ trực tiếp với cấu
              hình hệ thống và lịch sử kiểm toán trên backend NestJS.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
