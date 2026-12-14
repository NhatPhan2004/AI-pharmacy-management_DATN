import { useState, useEffect, useCallback } from "react";

export interface IPharmacySettings {
  pharmacyName: string;
  phone: string;
  address: string;
  morningShift: string;
  afternoonShift: string;
  eveningShift: string;
  nearExpiryAlertDays: number;
  defaultSafetyStock: number;
  autoFefoPriority: boolean;
  blockExpiredBatchSale: boolean;
  requireRxPrescriptionCheck: boolean;
  promptCustomerOnPos: boolean;
}

export const DEFAULT_PHARMACY_SETTINGS: IPharmacySettings = {
  pharmacyName: "Nhà thuốc PharmAI",
  phone: "",
  address: "",
  morningShift: "06:00 – 13:00",
  afternoonShift: "13:00 – 18:00",
  eveningShift: "18:00 – 22:00",
  nearExpiryAlertDays: 90,
  defaultSafetyStock: 20,
  autoFefoPriority: true,
  blockExpiredBatchSale: true,
  requireRxPrescriptionCheck: true,
  promptCustomerOnPos: true,
};

const STORAGE_KEY = "pharmai_admin_settings_v1";

function loadInitialSettings(): IPharmacySettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PHARMACY_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<IPharmacySettings>;
    return {
      ...DEFAULT_PHARMACY_SETTINGS,
      ...parsed,
      nearExpiryAlertDays: Number(
        parsed.nearExpiryAlertDays ??
          DEFAULT_PHARMACY_SETTINGS.nearExpiryAlertDays,
      ),
      defaultSafetyStock: Number(
        parsed.defaultSafetyStock ??
          DEFAULT_PHARMACY_SETTINGS.defaultSafetyStock,
      ),
    };
  } catch {
    return DEFAULT_PHARMACY_SETTINGS;
  }
}

export const useAdminSettings = () => {
  const [settings, setSettings] =
    useState<IPharmacySettings>(loadInitialSettings);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    if (!savedNotice) return;
    const timer = window.setTimeout(() => {
      setSavedNotice(null);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [savedNotice]);

  const updateField = useCallback(
    <K extends keyof IPharmacySettings>(
      key: K,
      value: IPharmacySettings[K],
    ) => {
      setValidationError(null);
      setSavedNotice(null);
      setSettings((prev) => ({
        ...prev,
        [key]: value,
      }));
    },
    [],
  );

  const saveSettings = useCallback(() => {
    const trimmedName = settings.pharmacyName.trim();
    if (!trimmedName) {
      setValidationError("Tên nhà thuốc không được để trống.");
      return;
    }

    const alertDays = Number(settings.nearExpiryAlertDays);
    if (Number.isNaN(alertDays) || alertDays < 1 || alertDays > 3650) {
      setValidationError(
        "Số ngày cảnh báo cận hạn phải nằm trong khoảng 1 – 3650 ngày.",
      );
      return;
    }

    const safetyStock = Number(settings.defaultSafetyStock);
    if (Number.isNaN(safetyStock) || safetyStock < 0) {
      setValidationError(
        "Ngưỡng tồn kho an toàn mặc định phải lớn hơn hoặc bằng 0.",
      );
      return;
    }

    setIsSaving(true);
    setValidationError(null);

    try {
      const normalized: IPharmacySettings = {
        ...settings,
        pharmacyName: trimmedName,
        phone: settings.phone.trim(),
        address: settings.address.trim(),
        morningShift:
          settings.morningShift.trim() ||
          DEFAULT_PHARMACY_SETTINGS.morningShift,
        afternoonShift:
          settings.afternoonShift.trim() ||
          DEFAULT_PHARMACY_SETTINGS.afternoonShift,
        eveningShift:
          settings.eveningShift.trim() ||
          DEFAULT_PHARMACY_SETTINGS.eveningShift,
        nearExpiryAlertDays: Math.round(alertDays),
        defaultSafetyStock: Math.round(safetyStock),
      };

      localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      setSettings(normalized);
      setSavedNotice("Đã lưu cấu hình nhà thuốc & quy tắc vận hành.");
    } catch {
      setValidationError("Không thể lưu cấu hình vào bộ nhớ trình duyệt.");
    } finally {
      setIsSaving(false);
    }
  }, [settings]);

  const resetDefaults = useCallback(() => {
    setValidationError(null);
    setSettings(DEFAULT_PHARMACY_SETTINGS);
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(DEFAULT_PHARMACY_SETTINGS),
      );
    } catch {
      // Bỏ qua nếu storage bị chặn
    }
    setSavedNotice("Đã khôi phục toàn bộ cấu hình mặc định.");
  }, []);

  return {
    settings,
    updateField,
    saveSettings,
    resetDefaults,
    isSaving,
    savedNotice,
    validationError,
  };
};

export function getStoredPharmacySettings(): IPharmacySettings {
  return loadInitialSettings();
}
