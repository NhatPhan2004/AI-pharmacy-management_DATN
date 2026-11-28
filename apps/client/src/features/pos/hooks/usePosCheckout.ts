import { useState, useMemo, useCallback } from "react";
import { PaymentMethod, IPosOrderResponse } from "@pharmacy/shared";
import { apiClient } from "../../inventory/api/inventory.api";
import { IPosProductOption, IPosCartLine } from "../types/pos.types";
export function usePosCheckout(
  onSuccessOrder?: (order: IPosOrderResponse) => void,
) {
  const [cart, setCart] = useState<IPosCartLine[]>([]);
  const [customerName, setCustomerName] = useState("Khách lẻ");
  const [customerPhone, setCustomerPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    PaymentMethod.CASH,
  );
  const [amountPaid, setAmountPaid] = useState<number>(0);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const addProductToCart = useCallback((product: IPosProductOption) => {
    setErrorMsg(null);
    const defaultUnit =
      product.units.find((u) => u.isBaseUnit) || product.units[0];
    if (!defaultUnit) return;

    setCart((prev) => {
      const existingIdx = prev.findIndex(
        (item) =>
          item.product.id === product.id && item.unitId === defaultUnit.id,
      );
      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx] = {
          ...next[existingIdx],
          quantity: next[existingIdx].quantity + 1,
        };
        return next;
      }
      return [
        ...prev,
        {
          lineKey: `${product.id}-${defaultUnit.id}-${Date.now()}`,
          product,
          unitId: defaultUnit.id,
          quantity: 1,
        },
      ];
    });
  }, []);

  const updateLineUnit = useCallback((lineKey: string, unitId: string) => {
    setErrorMsg(null);
    setCart((prev) =>
      prev.map((item) =>
        item.lineKey === lineKey ? { ...item, unitId } : item,
      ),
    );
  }, []);

  const updateLineQuantity = useCallback(
    (lineKey: string, quantity: number) => {
      setErrorMsg(null);
      if (quantity <= 0) {
        setCart((prev) => prev.filter((item) => item.lineKey !== lineKey));
        return;
      }
      setCart((prev) =>
        prev.map((item) =>
          item.lineKey === lineKey ? { ...item, quantity } : item,
        ),
      );
    },
    [],
  );

  const removeLine = useCallback((lineKey: string) => {
    setCart((prev) => prev.filter((item) => item.lineKey !== lineKey));
  }, []);

  const enrichedLines = useMemo(() => {
    return cart.map((line) => {
      const unit =
        line.product.units.find((u) => u.id === line.unitId) ||
        line.product.units[0];
      const conversion = unit?.conversionToBase ?? 1;
      const unitPrice = Number(unit?.sellingPrice ?? 0);
      const requiredBaseQty = line.quantity * conversion;
      const isOverStock = requiredBaseQty > line.product.totalBaseStock;
      const subtotal = unitPrice * line.quantity;

      return {
        ...line,
        unit,
        unitPrice,
        requiredBaseQty,
        isOverStock,
        subtotal,
      };
    });
  }, [cart]);

  const totalAmount = useMemo(
    () => enrichedLines.reduce((sum, l) => sum + l.subtotal, 0),
    [enrichedLines],
  );

  const hasStockConflict = useMemo(
    () => enrichedLines.some((l) => l.isOverStock),
    [enrichedLines],
  );

  const changeAmount = useMemo(
    () => Math.max(0, Number(amountPaid) - totalAmount),
    [amountPaid, totalAmount],
  );

  const submitOrder = useCallback(async () => {
    setErrorMsg(null);
    if (enrichedLines.length === 0) {
      setErrorMsg("Vui lòng chọn ít nhất một sản phẩm vào hóa đơn.");
      return null;
    }
    if (hasStockConflict) {
      setErrorMsg(
        "Có sản phẩm vượt quá tồn kho khả dụng, vui lòng điều chỉnh số lượng.",
      );
      return null;
    }
    const effectivePaid =
      paymentMethod === PaymentMethod.CASH ? Number(amountPaid) : totalAmount;
    if (effectivePaid < totalAmount) {
      setErrorMsg("Số tiền khách trả chưa đủ thanh toán hóa đơn.");
      return null;
    }

    setSubmitting(true);
    try {
      const payload = {
        customerName,
        customerPhone: customerPhone || undefined,
        paymentMethod,
        amountPaid: effectivePaid,
        note: note || undefined,
        items: enrichedLines.map((l) => ({
          productId: l.product.id,
          unitId: l.unitId,
          quantity: l.quantity,
        })),
      };

      const rawRes = await apiClient.post("/pos/orders", payload);
      const body = rawRes.data as
        | IPosOrderResponse
        | { data?: IPosOrderResponse };
      const createdOrder: IPosOrderResponse =
        body && typeof body === "object" && "data" in body && body.data
          ? body.data
          : (body as IPosOrderResponse);

      setCart([]);
      setCustomerName("Khách lẻ");
      setCustomerPhone("");
      setAmountPaid(0);
      setNote("");
      onSuccessOrder?.(createdOrder);
      return createdOrder;
    } catch (err: unknown) {
      const axiosErr = err as {
        response?: { data?: { message?: string | string[] } };
      };
      const msg =
        axiosErr?.response?.data?.message ||
        "Lỗi xử lý thanh toán hóa đơn POS.";
      setErrorMsg(Array.isArray(msg) ? msg.join(", ") : msg);
      return null;
    } finally {
      setSubmitting(false);
    }
  }, [
    enrichedLines,
    hasStockConflict,
    paymentMethod,
    amountPaid,
    totalAmount,
    customerName,
    customerPhone,
    note,
    onSuccessOrder,
  ]);

  return {
    cart: enrichedLines,
    customerName,
    setCustomerName,
    customerPhone,
    setCustomerPhone,
    paymentMethod,
    setPaymentMethod,
    amountPaid,
    setAmountPaid,
    note,
    setNote,
    totalAmount,
    changeAmount,
    hasStockConflict,
    submitting,
    errorMsg,
    addProductToCart,
    updateLineUnit,
    updateLineQuantity,
    removeLine,
    submitOrder,
  };
}
