import React, { useEffect } from "react";
import { PaymentMethod } from "@pharmacy/shared";
import { IPosCartLine, IPosProductOption } from "../types/pos.types";
import styles from "../PosPage.module.scss";

const QUICK_CASH_AMOUNTS = [20000, 50000, 100000, 200000, 500000];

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
  amountPaid: number;
  totalAmount: number;
  changeAmount: number;
  hasStockConflict: boolean;
  submitting: boolean;
  errorMsg: string | null;
  onCustomerNameChange: (val: string) => void;
  onCustomerPhoneChange: (val: string) => void;
  onPaymentMethodChange: (val: PaymentMethod) => void;
  onAmountPaidChange: (val: number) => void;
  onUpdateUnit: (lineKey: string, unitId: string) => void;
  onUpdateQuantity: (lineKey: string, qty: number) => void;
  onRemoveLine: (lineKey: string) => void;
  onCheckout: () => void;
}

export const PosCartPanel: React.FC<PosCartPanelProps> = ({
  cart,
  customerName,
  customerPhone,
  paymentMethod,
  amountPaid,
  totalAmount,
  changeAmount,
  hasStockConflict,
  submitting,
  errorMsg,
  onCustomerNameChange,
  onCustomerPhoneChange,
  onPaymentMethodChange,
  onAmountPaidChange,
  onUpdateUnit,
  onUpdateQuantity,
  onRemoveLine,
  onCheckout,
}) => {
  useEffect(() => {
    if (paymentMethod !== PaymentMethod.CASH) {
      onAmountPaidChange(totalAmount);
    }
  }, [paymentMethod, totalAmount, onAmountPaidChange]);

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

        {cart.length === 0 ? (
          <div className={styles.emptyCart}>
            Chọn thuốc bên trái để thêm vào hóa đơn.
          </div>
        ) : (
          <div className={styles.cartList}>
            {cart.map((line) => (
              <div key={line.lineKey} className={styles.cartItem}>
                <div className={styles.cartItemTop}>
                  <div>
                    <strong>{line.product.name}</strong>
                    <div className={styles.activeIngredient}>
                      {line.unitPrice.toLocaleString("vi-VN")} đ ×{" "}
                      {line.quantity} ={" "}
                      <strong>{line.subtotal.toLocaleString("vi-VN")} đ</strong>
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
                    onChange={(e) => onUpdateUnit(line.lineKey, e.target.value)}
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
                    value={line.quantity}
                    onChange={(e) =>
                      onUpdateQuantity(
                        line.lineKey,
                        Math.max(1, Number(e.target.value)),
                      )
                    }
                  />
                </div>

                {line.isOverStock && (
                  <div className={styles.stockWarn}>
                    Vượt tồn kho ({line.requiredBaseQty} &gt;{" "}
                    {line.product.totalBaseStock} đv gốc)
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={styles.paymentSection}>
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
            <option value={PaymentMethod.CARD}>Thẻ</option>
          </select>

          <input
            type="number"
            min={0}
            placeholder="Tiền khách đưa"
            value={amountPaid || ""}
            disabled={paymentMethod !== PaymentMethod.CASH}
            onChange={(e) =>
              onAmountPaidChange(Math.max(0, Number(e.target.value)))
            }
          />
        </div>

        {paymentMethod === PaymentMethod.CASH && (
          <>
            <div className={styles.quickCashGroup}>
              {QUICK_CASH_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => onAmountPaidChange(amt)}
                >
                  +{amt.toLocaleString("vi-VN")}đ
                </button>
              ))}
              <button
                type="button"
                onClick={() => onAmountPaidChange(totalAmount)}
              >
                Đủ tiền
              </button>
            </div>

            <div className={styles.summaryLine}>
              <span>Tiền thừa trả khách:</span>
              <strong>{changeAmount.toLocaleString("vi-VN")} đ</strong>
            </div>
          </>
        )}

        {errorMsg && <div className={styles.errorBox}>{errorMsg}</div>}

        <button
          type="button"
          className={styles.checkoutBtn}
          disabled={submitting || cart.length === 0 || hasStockConflict}
          onClick={onCheckout}
        >
          {submitting
            ? "Đang trừ kho FEFO & xuất hóa đơn..."
            : "Thanh toán & Xuất hóa đơn"}
        </button>
      </div>
    </aside>
  );
};
