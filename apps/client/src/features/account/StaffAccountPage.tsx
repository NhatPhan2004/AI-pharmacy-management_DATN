import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Save,
  KeyRound,
  UserCircle2,
  Clock,
  ShieldCheck,
  Eye,
  EyeOff,
} from "lucide-react";
import { useStaffAccount } from "./hooks/useStaffAccount";
import styles from "./StaffAccountPage.module.scss";

export const StaffAccountPage: React.FC = () => {
  const navigate = useNavigate();
  const [showPasswords, setShowPasswords] = useState(false);

  const {
    displayName,
    displayRole,
    usernameText,
    emailText,
    pharmacySettings,
    profileForm,
    updateProfileField,
    saveProfile,
    isSavingProfile,
    profileError,
    profileSuccess,
    passwordForm,
    updatePasswordField,
    submitPasswordChange,
    isChangingPassword,
    passwordError,
    passwordSuccess,
  } = useStaffAccount();

  return (
    <div className={styles.pageContainer}>
      {/* Header */}
      <div className={styles.headerCard}>
        <div className={styles.titleGroup}>
          <span className={styles.badge}>Hồ sơ nhân sự quầy bán</span>
          <h1>Tài Khoản &amp; Bảo Mật Cá Nhân</h1>
          <p>
            Quản lý thông tin liên hệ ca trực, theo dõi quy định bán lẻ FEFO/Rx
            đang áp dụng và cập nhật mật khẩu đăng nhập.
          </p>
        </div>

        <button
          type="button"
          className={styles.btnSecondary}
          onClick={() => navigate("/dashboard")}
        >
          <ArrowLeft size={15} />
          <span>Về bàn làm việc</span>
        </button>
      </div>

      <div className={styles.mainGrid}>
        {/* Cột trái: Thẻ định danh & Quy định ca trực */}
        <aside className={styles.leftColumn}>
          <div className={styles.identityCard}>
            <div className={styles.avatarCircle}>
              {displayName.charAt(0).toUpperCase()}
            </div>
            <h2 className={styles.staffName}>{displayName}</h2>
            <span className={styles.rolePill}>{displayRole}</span>

            <div className={styles.infoList}>
              <div className={styles.infoRow}>
                <span>Tên đăng nhập</span>
                <strong>{usernameText}</strong>
              </div>
              <div className={styles.infoRow}>
                <span>Email</span>
                <strong>{emailText}</strong>
              </div>
              <div className={styles.infoRow}>
                <span>Cơ sở làm việc</span>
                <strong>{pharmacySettings.pharmacyName}</strong>
              </div>
              <div className={styles.infoRow}>
                <span>Trạng thái</span>
                <strong className={styles.activeStatus}>Đang hoạt động</strong>
              </div>
            </div>
          </div>

          <div className={styles.ruleCard}>
            <div className={styles.ruleHeader}>
              <Clock size={16} />
              <h3>Khung Giờ Ca &amp; Quy Định Quầy</h3>
            </div>

            <div className={styles.shiftBox}>
              <div>
                <span>Ca sáng</span>
                <strong>{pharmacySettings.morningShift}</strong>
              </div>
              <div>
                <span>Ca chiều</span>
                <strong>{pharmacySettings.afternoonShift}</strong>
              </div>
              <div>
                <span>Ca tối</span>
                <strong>{pharmacySettings.eveningShift}</strong>
              </div>
            </div>

            <div className={styles.policyNote}>
              <ShieldCheck size={15} />
              <span>
                Ưu tiên xuất FEFO (cảnh báo ≤{" "}
                {pharmacySettings.nearExpiryAlertDays} ngày)
                {pharmacySettings.requireRxPrescriptionCheck
                  ? " • Bắt buộc đối chiếu toa thuốc Rx"
                  : ""}
              </span>
            </div>
          </div>
        </aside>

        {/* Cột phải: Form cập nhật hồ sơ & Đổi mật khẩu */}
        <div className={styles.rightColumn}>
          <section className={styles.panelCard}>
            <div className={styles.panelHeader}>
              <div className={`${styles.panelIcon} ${styles.iconTeal}`}>
                <UserCircle2 size={18} />
              </div>
              <div>
                <h2>Thông Tin Hồ Sơ Nhân Viên</h2>
                <p>
                  Tên đăng nhập và vai trò do Quản trị viên cấp; bạn có thể cập
                  nhật thông tin liên hệ cá nhân
                </p>
              </div>
            </div>

            {profileError ? (
              <div className={styles.errorBanner}>{profileError}</div>
            ) : null}
            {profileSuccess ? (
              <div className={styles.successBanner}>{profileSuccess}</div>
            ) : null}

            <div className={styles.formGrid}>
              <div className={styles.fieldGroup}>
                <label htmlFor="staffFullName">Họ và tên hiển thị</label>
                <input
                  id="staffFullName"
                  type="text"
                  className={styles.input}
                  value={profileForm.fullName}
                  onChange={(e) =>
                    updateProfileField("fullName", e.target.value)
                  }
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="staffPhone">Số điện thoại liên hệ</label>
                <input
                  id="staffPhone"
                  type="text"
                  className={styles.input}
                  value={profileForm.phone}
                  onChange={(e) => updateProfileField("phone", e.target.value)}
                  placeholder="VD: 09xx xxx xxx"
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="staffUsernameReadonly">Tên đăng nhập</label>
                <input
                  id="staffUsernameReadonly"
                  type="text"
                  className={`${styles.input} ${styles.readonlyInput}`}
                  value={usernameText}
                  readOnly
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="staffRoleReadonly">Vai trò hệ thống</label>
                <input
                  id="staffRoleReadonly"
                  type="text"
                  className={`${styles.input} ${styles.readonlyInput}`}
                  value={displayRole}
                  readOnly
                />
              </div>

              <div className={`${styles.fieldGroup} ${styles.fullSpan}`}>
                <label htmlFor="staffShiftNote">
                  Ghi chú ca trực / Chuyên môn tư vấn
                </label>
                <input
                  id="staffShiftNote"
                  type="text"
                  className={styles.input}
                  value={profileForm.shiftNote}
                  onChange={(e) =>
                    updateProfileField("shiftNote", e.target.value)
                  }
                  placeholder="VD: Phụ trách quầy bán lẻ ca sáng, tư vấn dược mỹ phẩm..."
                />
              </div>
            </div>

            <div className={styles.cardFooter}>
              <button
                type="button"
                className={styles.btnPrimary}
                onClick={() => void saveProfile()}
                disabled={isSavingProfile}
              >
                <Save size={15} />
                <span>{isSavingProfile ? "Đang lưu..." : "Lưu thông tin"}</span>
              </button>
            </div>
          </section>

          <section className={styles.panelCard}>
            <div className={styles.panelHeader}>
              <div className={`${styles.panelIcon} ${styles.iconAmber}`}>
                <KeyRound size={18} />
              </div>
              <div className={styles.headerFlex}>
                <div>
                  <h2>Đổi Mật Khẩu Đăng Nhập</h2>
                  <p>
                    Sử dụng mật khẩu tối thiểu 6 ký tự và không chia sẻ cho
                    người khác
                  </p>
                </div>

                <button
                  type="button"
                  className={styles.toggleEyeBtn}
                  onClick={() => setShowPasswords((v) => !v)}
                >
                  {showPasswords ? <EyeOff size={14} /> : <Eye size={14} />}
                  <span>{showPasswords ? "Ẩn" : "Hiện"}</span>
                </button>
              </div>
            </div>

            {passwordError ? (
              <div className={styles.errorBanner}>{passwordError}</div>
            ) : null}
            {passwordSuccess ? (
              <div className={styles.successBanner}>{passwordSuccess}</div>
            ) : null}

            <div className={styles.formGrid}>
              <div className={`${styles.fieldGroup} ${styles.fullSpan}`}>
                <label htmlFor="currentPassword">Mật khẩu hiện tại</label>
                <input
                  id="currentPassword"
                  type={showPasswords ? "text" : "password"}
                  className={styles.input}
                  value={passwordForm.currentPassword}
                  onChange={(e) =>
                    updatePasswordField("currentPassword", e.target.value)
                  }
                  placeholder="Nhập mật khẩu đang dùng"
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="newPassword">Mật khẩu mới</label>
                <input
                  id="newPassword"
                  type={showPasswords ? "text" : "password"}
                  className={styles.input}
                  value={passwordForm.newPassword}
                  onChange={(e) =>
                    updatePasswordField("newPassword", e.target.value)
                  }
                  placeholder="Tối thiểu 6 ký tự"
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="confirmPassword">Xác nhận mật khẩu mới</label>
                <input
                  id="confirmPassword"
                  type={showPasswords ? "text" : "password"}
                  className={styles.input}
                  value={passwordForm.confirmPassword}
                  onChange={(e) =>
                    updatePasswordField("confirmPassword", e.target.value)
                  }
                  placeholder="Nhập lại mật khẩu mới"
                />
              </div>
            </div>

            <div className={styles.cardFooter}>
              <button
                type="button"
                className={styles.btnPrimary}
                onClick={() => void submitPasswordChange()}
                disabled={isChangingPassword}
              >
                <KeyRound size={15} />
                <span>
                  {isChangingPassword ? "Đang cập nhật..." : "Đổi mật khẩu"}
                </span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
