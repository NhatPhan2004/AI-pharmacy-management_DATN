import React, { useEffect, useState } from "react";
import { customersApi } from "../api/customers.api";
import { ICustomer } from "../types/customer.types";
import styles from "../CustomersPage.module.scss";

interface CustomerHistoryModalProps {
  customerId: string | null;
  onClose: () => void;
}

export const CustomerHistoryModal: React.FC<CustomerHistoryModalProps> = ({
  customerId,
  onClose,
}) => {
  const [detail, setDetail] = useState<ICustomer | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!customerId) return;
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await customersApi.getCustomerDetail(customerId);
        if (active) setDetail(res);
      } catch {
        if (active) setDetail(null);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [customerId]);

  if (!customerId) return null;

  return (
    <div className={styles.modalBackdrop} onClick={onClose}>
      <div
        className={`${styles.modalCard} ${styles.historyCard}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.modalHeader}>
          <h3>Lịch sử mua hàng{detail ? ` — ${detail.full_name}` : ""}</h3>
          <button type="button" onClick={onClose} className={styles.closeBtn}>
            ✕
          </button>
        </div>

        <div className={styles.modalBody}>
          {loading ? (
            <div className={styles.emptyState}>
              Đang tải lịch sử đơn hàng...
            </div>
          ) : !detail ? (
            <div className={styles.emptyState}>
              Không tải được lịch sử khách hàng.
            </div>
          ) : (
            <>
              <div className={styles.historyMeta}>
                <div>
                  <strong>SĐT:</strong> {detail.phone || "—"}
                </div>
                <div>
                  <strong>Số đơn đã mua:</strong> {detail.orderCount ?? 0}
                </div>
                <div>
                  <strong>Tổng chi tiêu:</strong>{" "}
                  {Number(detail.totalSpent ?? 0).toLocaleString("vi-VN")} đ
                </div>
              </div>

              {detail.note && (
                <div className={styles.noteBox}>
                  <strong>Ghi chú tư vấn / cơ địa:</strong> {detail.note}
                </div>
              )}

              {!detail.orders || detail.orders.length === 0 ? (
                <div className={styles.emptyState}>
                  Khách hàng chưa có hóa đơn nào trên POS.
                </div>
              ) : (
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Mã đơn</th>
                      <th>Ngày mua</th>
                      <th>Thanh toán</th>
                      <th className={styles.thRight}>Giá trị</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.orders.map((ord) => (
                      <tr key={ord.id}>
                        <td className={styles.boldCell}>{ord.orderCode}</td>
                        <td>
                          {new Date(ord.createdAt).toLocaleString("vi-VN")}
                        </td>
                        <td>{ord.paymentMethod}</td>
                        <td className={styles.tdRight}>
                          {Number(ord.totalAmount).toLocaleString("vi-VN")} đ
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
