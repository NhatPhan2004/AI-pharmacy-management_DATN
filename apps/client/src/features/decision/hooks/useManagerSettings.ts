import { useEffect, useState } from "react";
import { apiClient } from "../../inventory/api/inventory.api";

export interface ManagerSettingsConfig {
  leadTimeDays: number;
  forecastCycleDays: number;
  nearExpiryDays: number;
  autoHighlightCritical: boolean;
}

export const MANAGER_SETTINGS_STORAGE_KEY = "pharmai_manager_settings_v1";
const MANAGER_SETTINGS_EVENT = "pharmai:manager-settings-updated";

export const DEFAULT_MANAGER_SETTINGS: ManagerSettingsConfig = {
  leadTimeDays: 3,
  forecastCycleDays: 14,
  nearExpiryDays: 90,
  autoHighlightCritical: true,
};

export function normalizeManagerSettings(
  input?: Partial<ManagerSettingsConfig> | null,
): ManagerSettingsConfig {
  const src = input ?? {};
  return {
    leadTimeDays: Math.max(
      1,
      Math.min(
        60,
        Number(src.leadTimeDays ?? DEFAULT_MANAGER_SETTINGS.leadTimeDays) || 3,
      ),
    ),
    forecastCycleDays: Math.max(
      1,
      Math.min(
        90,
        Number(
          src.forecastCycleDays ?? DEFAULT_MANAGER_SETTINGS.forecastCycleDays,
        ) || 14,
      ),
    ),
    nearExpiryDays: Math.max(
      7,
      Math.min(
        365,
        Number(src.nearExpiryDays ?? DEFAULT_MANAGER_SETTINGS.nearExpiryDays) ||
          90,
      ),
    ),
    autoHighlightCritical:
      typeof src.autoHighlightCritical === "boolean"
        ? src.autoHighlightCritical
        : DEFAULT_MANAGER_SETTINGS.autoHighlightCritical,
  };
}

export function readManagerSettings(): ManagerSettingsConfig {
  if (typeof window === "undefined") return DEFAULT_MANAGER_SETTINGS;
  try {
    const raw = window.localStorage.getItem(MANAGER_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_MANAGER_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ManagerSettingsConfig>;
    return normalizeManagerSettings(parsed);
  } catch {
    return DEFAULT_MANAGER_SETTINGS;
  }
}

export function writeManagerSettings(
  config: ManagerSettingsConfig,
): ManagerSettingsConfig {
  const normalized = normalizeManagerSettings(config);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        MANAGER_SETTINGS_STORAGE_KEY,
        JSON.stringify(normalized),
      );
      window.dispatchEvent(
        new CustomEvent<ManagerSettingsConfig>(MANAGER_SETTINGS_EVENT, {
          detail: normalized,
        }),
      );
    } catch {
      // Bỏ qua nếu trình duyệt chặn storage
    }
  }
  return normalized;
}

export async function syncManagerSettingsFromServer(): Promise<ManagerSettingsConfig> {
  try {
    const res = await apiClient.get("/ai/manager-settings");
    const raw = res.data as {
      data?: Partial<ManagerSettingsConfig>;
    } & Partial<ManagerSettingsConfig>;
    const payload = raw?.data && typeof raw.data === "object" ? raw.data : raw;
    if (
      payload &&
      ("leadTimeDays" in payload ||
        "forecastCycleDays" in payload ||
        "nearExpiryDays" in payload)
    ) {
      return writeManagerSettings(normalizeManagerSettings(payload));
    }
  } catch {
    // Dùng cấu hình cục bộ nếu chưa có endpoint hoặc offline
  }
  return readManagerSettings();
}

export async function persistManagerSettingsToServer(
  config: ManagerSettingsConfig,
): Promise<{ synced: boolean; config: ManagerSettingsConfig }> {
  const normalized = writeManagerSettings(config);
  try {
    const res = await apiClient.put("/ai/manager-settings", normalized);
    const raw = res.data as {
      data?: Partial<ManagerSettingsConfig>;
    } & Partial<ManagerSettingsConfig>;
    const serverCfg =
      raw?.data && typeof raw.data === "object" ? raw.data : raw;
    const merged = writeManagerSettings(
      normalizeManagerSettings({ ...normalized, ...serverCfg }),
    );
    return { synced: true, config: merged };
  } catch {
    return { synced: false, config: normalized };
  }
}

export function useLiveManagerSettings(): ManagerSettingsConfig {
  const [settings, setSettings] = useState<ManagerSettingsConfig>(() =>
    readManagerSettings(),
  );

  useEffect(() => {
    const handleCustom = (event: Event) => {
      const customEvent = event as CustomEvent<ManagerSettingsConfig>;
      if (customEvent.detail) {
        setSettings(normalizeManagerSettings(customEvent.detail));
      } else {
        setSettings(readManagerSettings());
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === MANAGER_SETTINGS_STORAGE_KEY) {
        setSettings(readManagerSettings());
      }
    };

    window.addEventListener(MANAGER_SETTINGS_EVENT, handleCustom);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(MANAGER_SETTINGS_EVENT, handleCustom);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  return settings;
}
