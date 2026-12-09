import React, { useState, useEffect } from "react";
import {
  ICreateCustomerPayload,
  ICustomer,
  IUpdateCustomerPayload,
} from "../types/customer.types";
import styles from "../CustomersPage.module.scss";

interface CustomerFormModalProps {
  open: boolean;
  editingCustomer: ICustomer | null;
  isAdmin: boolean;
  submitting: boolean;
  onClose: () => void;
  onCreate: (payload: ICreateCustomerPayload) => Promise<boolean>;
  onUpdate: (id: string, payload: IUpdateCustomerPayload) => Promise<boolean>;
}

export const CustomerFormModal: React.FC<CustomerFormModalProps> = ({
  open,
  editingCustomer,
  isAdmin,
  submitting,
  onClose,
  onCreate,
  onUpdate,
}) => {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [formErr, setFormErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      setFormErr(null);
      if (editingCustomer) {
        setFullName(editingCustomer.full_name ?? "");
        setPhone(editingCustomer.phone ?? "");
        setAddress(editingCustomer.address ?? "");
        setNote(editingCustomer.note ?? "");
        setIsActive(Boolean(editingCustomer.is_active));
      } else {
        setFullName("");
        setPhone("");
        setAddress("");
        setNote("");
        setIsActive(true);
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, [open, editingCustomer]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);

    if (!fullName.trim()) {
      setFormErr("Vui lòng nhập họ tên khách hàng.");
      return;
    }

    if (editingCustomer) {
      const ok = await onUpdate(editingCustomer.id, {
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        address: address.trim() || null,
        note: note.trim() || null,
        is_active: isAdmin ? isActive : editingCustomer.is_active,
      });
      if (ok) onClose();
    } else {
      const ok = await onCreate({
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        address: address.trim() || null,
        note: note.trim() || null,
        is_active: true,
      });
      if (ok) onClose();
    }
  };

  return (
    <div className={styles.modalBackdrop} onClick={onClose}>
      <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h3>
            {editingCustomer
              ? `Cập nhật khách hàng: ${editingCustomer.full_name}`
              : isAdmin
                ? "Thêm khách hàng mới"
                : "Thêm nhanh khách hàng tại quầy"}
          </h3>
          <button type="button" onClick={onClose} className={styles.closeBtn}>
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.modalBody}>
          {formErr && <div className={styles.alertError}>{formErr}</div>}

          <div className={styles.fieldRow}>
            <div className={styles.fieldGroup}>
              <label>Họ và tên khách hàng *</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ví dụ: Trần Thị Mai"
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

          <div className={styles.fieldGroup}>
            <label>Địa chỉ</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Số nhà, đường, phường/xã..."
            />
          </div>

          <div className={styles.fieldGroup}>
            <label>Ghi chú cơ địa / dị ứng thuốc / lưu ý tư vấn</label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ví dụ: Dị ứng penicillin, khách mua thuốc huyết áp định kỳ..."
            />
          </div>

          {isAdmin && (
            <label className={styles.checkboxRow}>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              <span>Hồ sơ đang hoạt động</span>
            </label>
          )}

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
                : editingCustomer
                  ? "Lưu thay đổi"
                  : "Lưu khách hàng"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
