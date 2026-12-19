import React, { useEffect, useState } from "react";
import {
  SlidersHorizontal,
  RotateCcw,
  Save,
  CheckCircle2,
  UserCog,
  Cpu,
  Calculator,
} from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import {
  DEFAULT_MANAGER_SETTINGS,
  ManagerSettingsConfig,
  normalizeManagerSettings,
  persistManagerSettingsToServer,
  readManagerSettings,
  syncManagerSettingsFromServer,
} from "../hooks/useManagerSettings";
import styles from "./ManagerSettingsPage.module.scss";

export const ManagerSettingsPage: React.FC = () => {
  const { user } = useAuth();
  const [form, setForm] = useState<ManagerSettingsConfig>(() =>
    readManagerSettings(),
  );
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void syncManagerSettingsFromServer().then((serverCfg) => {
      if (active) setForm(serverCfg);
    });
    return () => {
      active = false;
    };
  }, []);

  const showNotice = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => setStatusMessage(null), 3200);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const normalized = normalizeManagerSettings(form);
      setForm(normalized);
      const { synced, config } =
        await persistManagerSettingsToServer(normalized);
      setForm(config);
      showNotice(
        synced
          ? "Đã lưu và đồng bộ cấu hình ROP/FEFO với hệ thống PharmAI."
          : "Đã lưu cấu hình ROP/FEFO và áp dụng ngay cho các trang quản lý.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (saving) return;
    setSaving(true);
    try {
      setForm(DEFAULT_MANAGER_SETTINGS);
      const { synced, config } = await persistManagerSettingsToServer(
        DEFAULT_MANAGER_SETTINGS,
      );
      setForm(config);
      showNotice(
        synced
          ? "Đã khôi phục cấu hình mặc định và đồng bộ với hệ thống."
          : "Đã khôi phục cấu hình mặc định (Lead Time 3 ngày, Chu kỳ 14 ngày, FEFO 90 ngày).",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.headerCard}>
        <div>
          <span className={styles.badge}>
            Cấu hình vận hành &amp; Hỗ trợ quyết định AI
          </span>
          <h1 className={styles.title}>Cài đặt Quản lý cửa hàng (Manager)</h1>
          <p className={styles.subtitle}>
            Điều chỉnh trực tiếp tham số tính điểm đặt hàng lại (ROP), chu kỳ dự
            báo nhu cầu và ngưỡng cảnh báo lô cận hạn FEFO cho toàn bộ luồng
            điều hành.
          </p>
        </div>
      </div>

      {statusMessage && (
        <div className={styles.successBanner}>
          <CheckCircle2 size={17} />
          <span>{statusMessage}</span>
        </div>
      )}

      <div className={styles.gridLayout}>
        <form className={styles.panelCard} onSubmit={(e) => void handleSave(e)}>
          <div className={styles.panelHeader}>
            <SlidersHorizontal size={18} />
            <div>
              <h2>Tham số ROP, Dự báo &amp; Cảnh báo FEFO</h2>
              <p>
                Áp dụng tức thì cho Tổng quan, Hỗ trợ quyết định AI và Báo cáo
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
              Dùng để tính ngưỡng đặt hàng lại (ROP) theo nhu cầu dự báo trong
              thời gian chờ nhập hàng.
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
              Xác định khung thời gian dự báo nhu cầu (`demand_forecasts`) để đề
              xuất số lượng nhập bổ sung.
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
              Các lô thuốc có hạn dùng trong khoảng ngày này sẽ được đưa vào
              danh sách giám sát ưu tiên xuất trước (FEFO).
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
            <button
              type="submit"
              className={styles.primaryBtn}
              disabled={saving}
            >
              <Save size={16} />
              {saving ? "Đang lưu..." : "Lưu cấu hình"}
            </button>
            <button
              type="button"
              className={styles.secondaryBtn}
              disabled={saving}
              onClick={() => void handleReset()}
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

          <div className={styles.panelCard}>
            <div className={styles.panelHeader}>
              <Calculator size={18} />
              <div>
                <h2>Quy tắc tính toán đang áp dụng</h2>
                <p>Cập nhật theo tham số hiện hành</p>
              </div>
            </div>
            <div className={styles.infoList}>
              <div className={styles.infoRow}>
                <span>Ngưỡng ROP</span>
                <strong>
                  Nhu cầu dự báo/ngày &times; {form.leadTimeDays} ngày + Tồn an
                  toàn
                </strong>
              </div>
              <div className={styles.infoRow}>
                <span>Chu kỳ dự báo</span>
                <strong>{form.forecastCycleDays} ngày</strong>
              </div>
              <div className={styles.infoRow}>
                <span>Cửa sổ FEFO</span>
                <strong>{form.nearExpiryDays} ngày tới</strong>
              </div>
            </div>
          </div>

          <div className={styles.noteCard}>
            <div className={styles.noteTitle}>
              <Cpu size={17} />
              <span>Cơ chế đồng bộ vận hành</span>
            </div>
            <p>
              Mọi thay đổi về Lead Time, chu kỳ dự báo và ngưỡng FEFO được áp
              dụng trực tiếp cho động cơ dự báo, gợi ý nhập hàng và lưu vết kế
              hoạch trên hệ thống PharmAI.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
