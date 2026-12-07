import React, { useState, useEffect, useMemo } from "react";
import {
  ICreateStaffPayload,
  IRoleOption,
  IStaffUser,
  IUpdateStaffPayload,
} from "../types/user.types";
import styles from "../StaffManagementPage.module.scss";

interface StaffFormModalProps {
  open: boolean;
  editingUser: IStaffUser | null;
  roles: IRoleOption[];
  submitting: boolean;
  onClose: () => void;
  onCreate: (payload: ICreateStaffPayload) => Promise<boolean>;
  onUpdate: (id: string, payload: IUpdateStaffPayload) => Promise<boolean>;
}

const FALLBACK_ROLES: IRoleOption[] = [
  { id: "1", name: "ADMIN" },
  { id: "2", name: "MANAGER" },
  { id: "3", name: "STAFF" },
];

export const StaffFormModal: React.FC<StaffFormModalProps> = ({
  open,
  editingUser,
  roles,
  submitting,
  onClose,
  onCreate,
  onUpdate,
}) => {
  const roleOptions = useMemo(
    () => (roles.length > 0 ? roles : FALLBACK_ROLES),
    [roles],
  );

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [roleId, setRoleId] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [formErr, setFormErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    const resolveRoleId = (): string => {
      if (editingUser) {
        const directId = String(
          editingUser.role_id ?? editingUser.role?.id ?? "",
        );
        if (directId && roleOptions.some((r) => String(r.id) === directId)) {
          return directId;
        }
        const targetRoleName = (
          editingUser.roleName ||
          editingUser.role?.name ||
          ""
        )
          .trim()
          .toUpperCase();
        const matchedByName = roleOptions.find(
          (r) => r.name.trim().toUpperCase() === targetRoleName,
        );
        if (matchedByName) {
          return String(matchedByName.id);
        }
        return directId || String(roleOptions[0]?.id ?? "");
      }

      const defaultStaffRole =
        roleOptions.find((r) => {
          const n = r.name.toUpperCase();
          return (
            n.includes("STAFF") ||
            n.includes("DƯỢC SĨ") ||
            n.includes("BÁN LẺ") ||
            n.includes("BÁN HÀNG")
          );
        }) || roleOptions[0];

      return String(defaultStaffRole?.id ?? "");
    };

    const timer = window.setTimeout(() => {
      setFormErr(null);
      if (editingUser) {
        setFullName(editingUser.full_name ?? "");
        setUsername(editingUser.username ?? "");
        setPassword("");
        setPhone(editingUser.phone ?? "");
        setRoleId(resolveRoleId());
        setIsActive(Boolean(editingUser.is_active));
      } else {
        setFullName("");
        setUsername("");
        setPassword("");
        setPhone("");
        setRoleId(resolveRoleId());
        setIsActive(true);
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, [open, editingUser, roleOptions]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);

    if (!fullName.trim()) {
      setFormErr("Vui lòng nhập họ tên nhân viên.");
      return;
    }
    if (!username.trim()) {
      setFormErr("Vui lòng nhập tên đăng nhập.");
      return;
    }
    if (!editingUser && password.trim().length < 6) {
      setFormErr("Vui lòng nhập mật khẩu tối thiểu 6 ký tự.");
      return;
    }
    if (
      editingUser &&
      password.trim().length > 0 &&
      password.trim().length < 6
    ) {
      setFormErr("Mật khẩu mới phải có tối thiểu 6 ký tự.");
      return;
    }

    if (editingUser) {
      const payload: IUpdateStaffPayload = {
        full_name: fullName.trim(),
        username: username.trim().toLowerCase(),
        phone: phone.trim() || null,
        role_id: roleId,
        is_active: isActive,
      };
      if (password.trim()) {
        payload.password = password.trim();
      }
      const ok = await onUpdate(editingUser.id, payload);
      if (ok) onClose();
    } else {
      const ok = await onCreate({
        full_name: fullName.trim(),
        username: username.trim().toLowerCase(),
        password: password.trim(),
        phone: phone.trim() || undefined,
        role_id: roleId,
        is_active: isActive,
      });
      if (ok) onClose();
    }
  };

  return (
    <div className={styles.modalBackdrop} onClick={onClose}>
      <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h3>
            {editingUser
              ? `Cập nhật nhân viên: ${editingUser.full_name}`
              : "Thêm tài khoản nhân viên"}
          </h3>
          <button type="button" onClick={onClose} className={styles.closeBtn}>
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.modalBody}>
          {formErr && <div className={styles.alertError}>{formErr}</div>}

          <div className={styles.fieldGroup}>
            <label>Họ và tên *</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ví dụ: Nguyễn Văn An"
            />
          </div>

          <div className={styles.fieldRow}>
            <div className={styles.fieldGroup}>
              <label>Tên đăng nhập *</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="vd: ds_an01"
              />
            </div>

            <div className={styles.fieldGroup}>
              <label>Số điện thoại</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="09xxxxxxxx"
              />
            </div>
          </div>

          <div className={styles.fieldRow}>
            <div className={styles.fieldGroup}>
              <label>Vai trò *</label>
              <select
                value={roleId}
                onChange={(e) => setRoleId(e.target.value)}
              >
                {roleOptions.map((r) => (
                  <option key={r.id} value={String(r.id)}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.fieldGroup}>
              <label>
                {editingUser
                  ? "Mật khẩu mới (bỏ trống nếu giữ nguyên)"
                  : "Mật khẩu *"}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={editingUser ? "••••••" : "Tối thiểu 6 ký tự"}
              />
            </div>
          </div>

          <label className={styles.checkboxRow}>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            <span>Tài khoản đang hoạt động (cho phép đăng nhập)</span>
          </label>

          <div className={styles.modalFooter}>
            <button
              type="button"
              onClick={onClose}
              className={styles.secondaryBtn}
              disabled={submitting}
            >
              Hủy
            </button>
            <button
              type="submit"
              className={styles.primaryBtn}
              disabled={submitting}
            >
              {submitting
                ? "Đang lưu..."
                : editingUser
                  ? "Lưu thay đổi"
                  : "Tạo tài khoản"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
