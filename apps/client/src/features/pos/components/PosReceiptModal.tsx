import React from "react";
import { IPosOrderResponse } from "@pharmacy/shared";
import styles from "../PosPage.module.scss";

interface PosReceiptModalProps {
  order: IPosOrderResponse | null;
  onClose: () => void;
}

export const PosReceiptModal: React.FC<PosReceiptModalProps> = ({
  order,
  onClose,
}) => {
  if (!order) return null;

  return (
    <div className={styles.successBanner}>
      <div>
        Đã xuất hóa đơn <strong>{order.orderCode}</strong> ({order.customerName}
        ) — Tổng:{" "}
        <strong>{Number(order.totalAmount).toLocaleString("vi-VN")} đ</strong>
      </div>
      <button type="button" onClick={onClose} className={styles.removeBtn}>
        Đóng
      </button>
    </div>
  );
};
