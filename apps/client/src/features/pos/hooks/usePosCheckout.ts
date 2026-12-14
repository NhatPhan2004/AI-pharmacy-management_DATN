import { useState, useMemo, useCallback } from "react";
import { PaymentMethod, IPosOrderResponse } from "@pharmacy/shared";
import { apiClient } from "../../inventory/api/inventory.api";
import {
  IPosProductOption,
  IPosCartLine,
  IPrescriptionForm,
} from "../types/pos.types";

const buildLineKey = (productId: string, unitId: string) =>
  `${productId}__${unitId}`;

export function isRxProduct(product: IPosProductOption): boolean {
  if (typeof product.isPrescription === "boolean") {
    return product.isPrescription;
  }
  const text = (product.usageInstructions || "").toLowerCase();
  return (
    text.includes("theo toa") ||
    text.includes("kê đơn") ||
    text.includes("bác sĩ")
  );
}

const INITIAL_RX_FORM: IPrescriptionForm = {
  prescriptionCode: "",
  clinicOrDoctor: "",
  verifiedByPharmacist: false,
};

export function usePosCheckout(
  onSuccessOrder?: (order: IPosOrderResponse) => void,
) {
  const [cart, setCart] = useState<IPosCartLine[]>([]);
  const [customerName, setCustomerName] = useState("Khách lẻ");
  const [customerPhone, setCustomerPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    PaymentMethod.CASH,
  );
  const [note, setNote] = useState("");
  const [prescriptionForm, setPrescriptionForm] =
    useState<IPrescriptionForm>(INITIAL_RX_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const addProductToCart = useCallback((product: IPosProductOption) => {
    setErrorMsg(null);
    const defaultUnit =
      product.units.find((u) => u.isBaseUnit) || product.units[0];
    if (!defaultUnit) return;

    const safeStock = Number(product.totalBaseStock ?? 0);
    const safeConversion = Math.max(
      1,
      Number(defaultUnit.conversionToBase ?? 1),
    );
    const maxQtyForUnit = Math.max(
      0,
      Math.floor((Number.isFinite(safeStock) ? safeStock : 0) / safeConversion),
    );

    if (maxQtyForUnit <= 0) {
      setErrorMsg(`"${product.name}" đã hết tồn kho khả dụng.`);
      return;
    }

    const targetKey = buildLineKey(product.id, defaultUnit.id);
    setCart((prev) => {
      const idx = prev.findIndex((item) => item.lineKey === targetKey);
      if (idx >= 0) {
        const next = [...prev];
        const currentQty = Number(next[idx].quantity);
        const validCurrentQty =
          Number.isFinite(currentQty) && currentQty > 0
            ? Math.floor(currentQty)
            : 1;
        next[idx] = {
          ...next[idx],
          quantity: Math.min(maxQtyForUnit, validCurrentQty + 1),
        };
        return next;
      }
      return [
        ...prev,
        {
          lineKey: targetKey,
          product,
          unitId: defaultUnit.id,
          quantity: 1,
        },
      ];
    });
  }, []);

  const updateLineUnit = useCallback((lineKey: string, newUnitId: string) => {
    setErrorMsg(null);
    setCart((prev) => {
      const target = prev.find((item) => item.lineKey === lineKey);
      if (!target) return prev;

      const newUnit =
        target.product.units.find((u) => u.id === newUnitId) ||
        target.product.units[0];
      if (!newUnit) return prev;

      const rawMaxQty = Math.floor(
        target.product.totalBaseStock / Math.max(1, newUnit.conversionToBase),
      );
      if (rawMaxQty <= 0) {
        setErrorMsg(
          `Tồn kho hiện tại (${target.product.totalBaseStock} ĐV gốc) không đủ 1 ${newUnit.unitName}.`,
        );
        return prev;
      }

      const clampedQty = Math.min(rawMaxQty, target.quantity);
      const mergedKey = buildLineKey(target.product.id, newUnit.id);

      const withoutCurrent = prev.filter((item) => item.lineKey !== lineKey);
      const dupIdx = withoutCurrent.findIndex(
        (item) => item.lineKey === mergedKey,
      );

      if (dupIdx >= 0) {
        const next = [...withoutCurrent];
        next[dupIdx] = {
          ...next[dupIdx],
          quantity: Math.min(rawMaxQty, next[dupIdx].quantity + clampedQty),
        };
        return next;
      }

      return prev.map((item) =>
        item.lineKey === lineKey
          ? {
              ...item,
              lineKey: mergedKey,
              unitId: newUnit.id,
              quantity: clampedQty,
            }
          : item,
      );
    });
  }, []);

  const updateLineQuantity = useCallback(
    (lineKey: string, quantity: number) => {
      setErrorMsg(null);
      if (!Number.isFinite(quantity) || Number.isNaN(quantity)) {
        return;
      }
      if (quantity <= 0) {
        setCart((prev) => prev.filter((item) => item.lineKey !== lineKey));
        return;
      }
      setCart((prev) =>
        prev.map((item) => {
          if (item.lineKey !== lineKey) return item;
          const unit =
            item.product.units.find((u) => u.id === item.unitId) ||
            item.product.units[0];
          const conversion = Math.max(1, Number(unit?.conversionToBase ?? 1));
          const safeStock = Math.max(
            0,
            Number(item.product.totalBaseStock ?? 0),
          );
          const maxQty = Math.max(1, Math.floor(safeStock / conversion));
          const safeQty = Math.min(maxQty, Math.max(1, Math.floor(quantity)));
          return {
            ...item,
            quantity: Number.isFinite(safeQty) ? safeQty : 1,
          };
        }),
      );
    },
    [],
  );

  const removeLine = useCallback((lineKey: string) => {
    setCart((prev) => prev.filter((item) => item.lineKey !== lineKey));
  }, []);

  const enrichedLines = useMemo(() => {
    const usedBaseByProduct = new Map<string, number>();
    const mapped = cart.map((line) => {
      const unit =
        line.product.units.find((u) => u.id === line.unitId) ||
        line.product.units[0];
      const conversion = Math.max(1, unit?.conversionToBase ?? 1);
      const unitPrice = Number(unit?.sellingPrice ?? 0);
      const requiredBaseQty = line.quantity * conversion;
      const subtotal = unitPrice * line.quantity;
      const isRx = isRxProduct(line.product);

      usedBaseByProduct.set(
        line.product.id,
        (usedBaseByProduct.get(line.product.id) ?? 0) + requiredBaseQty,
      );

      return {
        ...line,
        unit,
        unitPrice,
        requiredBaseQty,
        subtotal,
        isRx,
      };
    });

    return mapped.map((item) => ({
      ...item,
      isOverStock:
        (usedBaseByProduct.get(item.product.id) ?? 0) >
        item.product.totalBaseStock,
    }));
  }, [cart]);

  const totalAmount = useMemo(
    () => enrichedLines.reduce((sum, l) => sum + l.subtotal, 0),
    [enrichedLines],
  );

  const hasStockConflict = useMemo(
    () => enrichedLines.some((l) => l.isOverStock),
    [enrichedLines],
  );

  const hasPrescriptionItems = useMemo(
    () => enrichedLines.some((l) => l.isRx),
    [enrichedLines],
  );

  const isPrescriptionReady =
    !hasPrescriptionItems || prescriptionForm.verifiedByPharmacist;

  const submitOrder = useCallback(async () => {
    setErrorMsg(null);
    if (enrichedLines.length === 0) {
      setErrorMsg("Vui lòng chọn ít nhất một sản phẩm vào hóa đơn.");
      return null;
    }
    if (hasStockConflict) {
      setErrorMsg(
        "Có sản phẩm vượt quá tồn kho khả dụng khi cộng dồn theo đơn vị gốc.",
      );
      return null;
    }
    if (!isPrescriptionReady) {
      setErrorMsg(
        "Đơn hàng có thuốc kê đơn (Rx): vui lòng xác nhận đã kiểm tra toa thuốc hợp lệ.",
      );
      return null;
    }

    setSubmitting(true);
    try {
      const payload = {
        customerName: customerName.trim() || "Khách lẻ",
        customerPhone: customerPhone.trim() || undefined,
        paymentMethod,
        amountPaid: totalAmount,
        note: note.trim() || undefined,
        prescriptionInfo: hasPrescriptionItems
          ? {
              prescriptionCode:
                prescriptionForm.prescriptionCode.trim() || undefined,
              clinicOrDoctor:
                prescriptionForm.clinicOrDoctor.trim() || undefined,
              verifiedByPharmacist: prescriptionForm.verifiedByPharmacist,
            }
          : undefined,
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
      setNote("");
      setPrescriptionForm(INITIAL_RX_FORM);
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
    isPrescriptionReady,
    customerName,
    customerPhone,
    paymentMethod,
    totalAmount,
    note,
    hasPrescriptionItems,
    prescriptionForm,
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
    note,
    setNote,
    prescriptionForm,
    setPrescriptionForm,
    totalAmount,
    hasStockConflict,
    hasPrescriptionItems,
    isPrescriptionReady,
    submitting,
    errorMsg,
    addProductToCart,
    updateLineUnit,
    updateLineQuantity,
    removeLine,
    submitOrder,
  };
}
