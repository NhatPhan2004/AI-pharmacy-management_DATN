import React from "react";
import { Search, Eye, RefreshCw, Download, X, Layers } from "lucide-react";
import { IPosOrderRecord } from "../types/order.types";
import styles from "../PosPage.module.scss";

interface Props {
  orders: IPosOrderRecord[];
  loading: boolean;
  searchTerm: string;
  onSearchChange: (val: string) => void;
  paymentFilter: "ALL" | "CASH" | "TRANSFER" | "CARD";
  onPaymentFilterChange: (val: "ALL" | "CASH" | "TRANSFER" | "CARD") => void;
  staffFilter: string;
  onStaffFilterChange: (val: string) => void;
  staffOptions: string[];
  onRefresh: () => void;
  onExportCsv: () => void;
  selectedOrder: IPosOrderRecord | null;
  onSelectOrder: (order: IPosOrderRecord | null) => void;
}

const PAYMENT_LABELS: Record<IPosOrderRecord["paymentMethod"], string> = {
  CASH: "Tiền mặt",
  TRANSFER: "Chuyển khoản",
  CARD: "Thẻ ngân hàng",
};

export const PosOrdersTable: React.FC<Props> = ({
  orders,
  loading,
  searchTerm,
  onSearchChange,
  paymentFilter,
  onPaymentFilterChange,
  staffFilter,
  onStaffFilterChange,
  staffOptions,
  onRefresh,
  onExportCsv,
  selectedOrder,
  onSelectOrder,
}) => {
  return (
    <div className={styles.historyCard}>
      <div className={styles.historyToolbar}>
        <div className={styles.searchBox}>
          <Search size={16} color="#64748b" />
          <input
            type="text"
            placeholder="Tìm mã hóa đơn, khách hàng, SĐT hoặc dược sĩ bán..."
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>

        <div className={styles.filterActions}>
          <select
            value={staffFilter}
            onChange={(e) => onStaffFilterChange(e.target.value)}
            className={styles.filterSelect}
          >
            <option value="ALL">Tất cả dược sĩ bán</option>
            {staffOptions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          <select
            value={paymentFilter}
            onChange={(e) =>
              onPaymentFilterChange(
                e.target.value as "ALL" | "CASH" | "TRANSFER" | "CARD",
              )
            }
            className={styles.filterSelect}
          >
            <option value="ALL">Tất cả thanh toán</option>
            <option value="CASH">Tiền mặt</option>
            <option value="TRANSFER">Chuyển khoản</option>
            <option value="CARD">Thẻ ngân hàng</option>
          </select>

          <button
            type="button"
            onClick={onRefresh}
            className={styles.btnRefresh}
          >
            <RefreshCw size={15} /> Làm mới
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            className={styles.btnExport}
            disabled={orders.length === 0}
          >
            <Download size={15} /> Xuất CSV
          </button>
        </div>
      </div>

      <div className={styles.tableWrapper}>
        <table className={styles.ordersTable}>
          <thead>
            <tr>
              <th>Mã Hóa Đơn</th>
              <th>Thời Gian</th>
              <th>Khách Hàng</th>
              <th>Dược Sĩ Lập</th>
              <th>Thanh Toán</th>
              <th className={styles.alignRight}>Số Mặt Hàng</th>
              <th className={styles.alignRight}>Tổng Tiền</th>
              <th className={styles.alignCenter}>Đối Soát FEFO</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className={styles.emptyCell}>
                  Đang tải lịch sử đơn hàng...
                </td>
              </tr>
            ) : orders.length === 0 ? (
              <tr>
                <td colSpan={8} className={styles.emptyCell}>
                  Chưa có hóa đơn bán hàng nào phù hợp với bộ lọc.
                </td>
              </tr>
            ) : (
              orders.map((order) => (
                <tr key={order.id}>
                  <td className={styles.codeCell}>{order.orderCode}</td>
                  <td>{new Date(order.createdAt).toLocaleString("vi-VN")}</td>
                  <td>
                    <div className={styles.customerName}>
                      {order.customerName}
                    </div>
                    {order.customerPhone && (
                      <div className={styles.customerPhone}>
                        {order.customerPhone}
                      </div>
                    )}
                  </td>
                  <td>{order.staffName}</td>
                  <td>
                    <span className={styles.paymentBadge}>
                      {PAYMENT_LABELS[order.paymentMethod] ||
                        order.paymentMethod}
                    </span>
                  </td>
                  <td className={styles.alignRight}>{order.itemsCount}</td>
                  <td className={`${styles.alignRight} ${styles.amountCell}`}>
                    {Number(order.totalAmount).toLocaleString("vi-VN")} đ
                  </td>
                  <td className={styles.alignCenter}>
                    <button
                      type="button"
                      onClick={() => onSelectOrder(order)}
                      className={styles.btnViewDetail}
                    >
                      <Eye size={14} /> Chi tiết
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selectedOrder && (
        <div
          className={styles.modalBackdrop}
          onClick={() => onSelectOrder(null)}
        >
          <div
            className={styles.detailModal}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <div>
                <h3>
                  Chi Tiết Hóa Đơn & Lịch Sử Trừ FEFO —{" "}
                  {selectedOrder.orderCode}
                </h3>
                <p>
                  Lập lúc{" "}
                  {new Date(selectedOrder.createdAt).toLocaleString("vi-VN")} •
                  Dược sĩ: <strong>{selectedOrder.staffName}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectOrder(null)}
                className={styles.btnCloseModal}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.modalMeta}>
              <span>
                Khách hàng: <strong>{selectedOrder.customerName}</strong>
                {selectedOrder.customerPhone
                  ? ` (${selectedOrder.customerPhone})`
                  : ""}
              </span>
              <span>
                Thanh toán:{" "}
                <strong>{PAYMENT_LABELS[selectedOrder.paymentMethod]}</strong>
              </span>
              <span>
                Tổng thanh toán:{" "}
                <strong className={styles.amountCell}>
                  {Number(selectedOrder.totalAmount).toLocaleString("vi-VN")} đ
                </strong>
              </span>
            </div>

            <table className={styles.ordersTable}>
              <thead>
                <tr>
                  <th>Tên Thuốc</th>
                  <th>Đơn Vị Bán</th>
                  <th className={styles.alignRight}>SL</th>
                  <th className={styles.alignRight}>Đơn Giá</th>
                  <th className={styles.alignRight}>Thành Tiền</th>
                  <th>
                    <Layers size={13} className={styles.inlineIcon} /> Lô Xuất
                    FEFO
                  </th>
                </tr>
              </thead>
              <tbody>
                {(selectedOrder.items || []).map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className={styles.customerName}>
                        {item.productName}
                      </div>
                      <div className={styles.customerPhone}>{item.sku}</div>
                    </td>
                    <td>{item.unitName}</td>
                    <td className={styles.alignRight}>{item.quantity}</td>
                    <td className={styles.alignRight}>
                      {Number(item.unitPrice).toLocaleString("vi-VN")} đ
                    </td>
                    <td className={`${styles.alignRight} ${styles.amountCell}`}>
                      {Number(item.subtotal).toLocaleString("vi-VN")} đ
                    </td>
                    <td>
                      {item.batchAllocations &&
                      item.batchAllocations.length > 0 ? (
                        item.batchAllocations.map((b) => (
                          <div key={b.batchId} className={styles.batchTag}>
                            Lô {b.batchNumber} (HSD{" "}
                            {new Date(b.expiryDate).toLocaleDateString("vi-VN")}
                            ) • -{b.deductedBaseQty} {item.baseUnitName}
                          </div>
                        ))
                      ) : (
                        <span className={styles.customerPhone}>
                          Đã quy đổi {item.baseQuantity} {item.baseUnitName}{" "}
                          (FEFO)
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
