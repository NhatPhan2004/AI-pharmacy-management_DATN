import React from "react";
import { PaymentMethod } from "@pharmacy/shared";
import {
  IPosCartLine,
  IPosProductOption,
  IPrescriptionForm,
} from "../types/pos.types";
import type { ICustomer } from "../../customers/types/customer.types";
import { isRxProduct } from "../hooks/usePosCheckout";
import styles from "../PosPage.module.scss";

interface EnrichedCartLine extends IPosCartLine {
  unit?: IPosProductOption["units"][number];
  unitPrice: number;
  requiredBaseQty: number;
  isOverStock: boolean;
  subtotal: number;
}

interface PosCartPanelProps {
  cart: EnrichedCartLine[];
  customerName: string;
  customerPhone: string;
  paymentMethod: PaymentMethod;
  note: string;
  prescriptionForm: IPrescriptionForm;
  totalAmount: number;
  hasStockConflict: boolean;
  hasPrescriptionItems: boolean;
  isPrescriptionReady: boolean;
  submitting: boolean;
  errorMsg: string | null;
  onCustomerNameChange: (val: string) => void;
  onCustomerPhoneChange: (val: string) => void;
  onPaymentMethodChange: (val: PaymentMethod) => void;
  onNoteChange: (val: string) => void;
  onPrescriptionChange: (val: IPrescriptionForm) => void;
  onUpdateUnit: (lineKey: string, unitId: string) => void;
  onUpdateQuantity: (lineKey: string, qty: number) => void;
  onRemoveLine: (lineKey: string) => void;
  onCheckout: () => void;
  customerSuggestions?: ICustomer[];
  onSelectCustomer?: (customer: ICustomer) => void;
}

export const PosCartPanel: React.FC<PosCartPanelProps> = ({
  cart,
  customerName,
  customerPhone,
  paymentMethod,
  note,
  prescriptionForm,
  totalAmount,
  hasStockConflict,
  hasPrescriptionItems,
  isPrescriptionReady,
  submitting,
  errorMsg,
  onCustomerNameChange,
  onCustomerPhoneChange,
  onPaymentMethodChange,
  onNoteChange,
  onPrescriptionChange,
  onUpdateUnit,
  onUpdateQuantity,
  onRemoveLine,
  onCheckout,
  customerSuggestions = [],
  onSelectCustomer,
}) => {
  const transferContent = `PHARMAI ${
    customerPhone.trim() || customerName.trim() || "KHACHLE"
  }`;

  return (
    <aside className={styles.cartPanel}>
      <div>
        <h3 className={styles.panelTitle}>Hóa đơn hiện tại</h3>

        <div className={styles.customerRow}>
          <input
            type="text"
            placeholder="Tên khách hàng"
            value={customerName}
            onChange={(e) => onCustomerNameChange(e.target.value)}
          />
          <input
            type="text"
            placeholder="SĐT (tùy chọn)"
            value={customerPhone}
            onChange={(e) => onCustomerPhoneChange(e.target.value)}
          />
        </div>

        {customerSuggestions.length > 0 && (
          <div
            style={{
              border: "1px solid #cbd5e1",
              borderRadius: 8,
              background: "#ffffff",
              marginTop: 6,
              marginBottom: 8,
              maxHeight: 190,
              overflowY: "auto",
              boxShadow: "0 8px 20px rgba(15, 23, 42, 0.08)",
              zIndex: 20,
            }}
          >
            {customerSuggestions.map((cust) => (
              <button
                key={cust.id}
                type="button"
                onClick={() => onSelectCustomer?.(cust)}
                style={{
                  width: "100%",
                  textAlign: "left",
                  padding: "8px 12px",
                  border: "none",
                  borderBottom: "1px solid #f1f5f9",
                  background: "transparent",
                  cursor: "pointer",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <div>
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: 13,
                      color: "#0f172a",
                    }}
                  >
                    {cust.full_name}
                  </div>
                  <div style={{ fontSize: 12, color: "#64748b" }}>
                    {cust.phone || "Chưa có SĐT"}
                    {cust.note ? ` · ${cust.note}` : ""}
                  </div>
                </div>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: "#0f766e",
                    background: "#f0fdfa",
                    padding: "2px 8px",
                    borderRadius: 999,
                    whiteSpace: "nowrap",
                  }}
                >
                  Chọn
                </span>
              </button>
            ))}
          </div>
        )}

        {cart.length === 0 ? (
          <div className={styles.emptyCart}>
            Chọn thuốc bên trái để thêm vào hóa đơn.
          </div>
        ) : (
          <div className={styles.cartList}>
            {cart.map((line) => {
              const rx = isRxProduct(line.product);
              return (
                <div key={line.lineKey} className={styles.cartItem}>
                  <div className={styles.cartItemTop}>
                    <div>
                      <strong>{line.product.name}</strong>
                      {rx && <span className={styles.rxTag}>Rx - Kê đơn</span>}
                      <div className={styles.activeIngredient}>
                        {line.unitPrice.toLocaleString("vi-VN")} đ ×{" "}
                        {line.quantity} ={" "}
                        <strong>
                          {line.subtotal.toLocaleString("vi-VN")} đ
                        </strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      className={styles.removeBtn}
                      onClick={() => onRemoveLine(line.lineKey)}
                    >
                      Xóa
                    </button>
                  </div>

                  <div className={styles.cartItemControls}>
                    <select
                      value={line.unitId}
                      onChange={(e) =>
                        onUpdateUnit(line.lineKey, e.target.value)
                      }
                    >
                      {line.product.units.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.unitName} (x{u.conversionToBase})
                        </option>
                      ))}
                    </select>

                    <input
                      type="number"
                      min={1}
                      value={
                        Number.isFinite(line.quantity) && line.quantity > 0
                          ? line.quantity
                          : 1
                      }
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === "") return;
                        const parsed = Number(raw);
                        if (!Number.isFinite(parsed)) return;
                        onUpdateQuantity(
                          line.lineKey,
                          Math.max(1, Math.floor(parsed)),
                        );
                      }}
                    />
                  </div>

                  {line.isOverStock && (
                    <div className={styles.stockWarn}>
                      Vượt tồn kho ({line.requiredBaseQty} &gt;{" "}
                      {line.product.totalBaseStock} đv gốc)
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className={styles.paymentSection}>
        {hasPrescriptionItems && (
          <div className={styles.prescriptionBox}>
            <div className={styles.prescriptionTitle}>
              Thông tin toa thuốc kê đơn (Rx)
            </div>
            <input
              type="text"
              placeholder="Mã đơn thuốc / Nơi khám - Bác sĩ kê đơn"
              value={prescriptionForm.prescriptionCode}
              onChange={(e) =>
                onPrescriptionChange({
                  ...prescriptionForm,
                  prescriptionCode: e.target.value,
                })
              }
            />
            <label className={styles.rxCheckbox}>
              <input
                type="checkbox"
                checked={prescriptionForm.verifiedByPharmacist}
                onChange={(e) =>
                  onPrescriptionChange({
                    ...prescriptionForm,
                    verifiedByPharmacist: e.target.checked,
                  })
                }
              />
              <span>Dược sĩ đã kiểm tra toa thuốc hợp lệ</span>
            </label>
          </div>
        )}

        <div className={styles.summaryLine}>
          <span>Tổng thanh toán:</span>
          <strong>{totalAmount.toLocaleString("vi-VN")} đ</strong>
        </div>

        <div className={styles.paymentRow}>
          <select
            value={paymentMethod}
            onChange={(e) =>
              onPaymentMethodChange(e.target.value as PaymentMethod)
            }
          >
            <option value={PaymentMethod.CASH}>Tiền mặt</option>
            <option value={PaymentMethod.TRANSFER}>Chuyển khoản</option>
          </select>

          <input
            type="text"
            placeholder="Ghi chú hóa đơn..."
            value={note}
            onChange={(e) => onNoteChange(e.target.value)}
          />
        </div>

        {paymentMethod === PaymentMethod.TRANSFER && (
          <div className={styles.transferBox}>
            <div>
              <strong>Chuyển khoản:</strong>{" "}
              {totalAmount.toLocaleString("vi-VN")} đ
            </div>
            <div>
              Nội dung CK: <code>{transferContent}</code>
            </div>
          </div>
        )}

        {errorMsg && <div className={styles.errorBox}>{errorMsg}</div>}

        <button
          type="button"
          className={styles.checkoutBtn}
          disabled={
            submitting ||
            cart.length === 0 ||
            hasStockConflict ||
            !isPrescriptionReady
          }
          onClick={onCheckout}
        >
          {submitting
            ? "Đang trừ kho FEFO & xuất hóa đơn..."
            : paymentMethod === PaymentMethod.TRANSFER
              ? "Xác nhận CK & Xuất hóa đơn"
              : "Thanh toán & Xuất hóa đơn"}
        </button>
      </div>
    </aside>
  );
};
