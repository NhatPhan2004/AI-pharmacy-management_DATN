export interface ManagerSettingsConfig {
  leadTimeDays: number;
  forecastCycleDays: number;
  nearExpiryDays: number;
  autoHighlightCritical: boolean;
}

export const MANAGER_SETTINGS_STORAGE_KEY = "pharmai_manager_settings_v1";

export const DEFAULT_MANAGER_SETTINGS: ManagerSettingsConfig = {
  leadTimeDays: 3,
  forecastCycleDays: 14,
  nearExpiryDays: 90,
  autoHighlightCritical: true,
};

export function readManagerSettings(): ManagerSettingsConfig {
  if (typeof window === "undefined") return DEFAULT_MANAGER_SETTINGS;
  try {
    const raw = window.localStorage.getItem(MANAGER_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_MANAGER_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ManagerSettingsConfig>;
    return {
      leadTimeDays: Math.max(1, Number(parsed.leadTimeDays ?? 3)),
      forecastCycleDays: Math.max(1, Number(parsed.forecastCycleDays ?? 14)),
      nearExpiryDays: Math.max(7, Number(parsed.nearExpiryDays ?? 90)),
      autoHighlightCritical:
        typeof parsed.autoHighlightCritical === "boolean"
          ? parsed.autoHighlightCritical
          : true,
    };
  } catch {
    return DEFAULT_MANAGER_SETTINGS;
  }
}

export function writeManagerSettings(config: ManagerSettingsConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      MANAGER_SETTINGS_STORAGE_KEY,
      JSON.stringify(config),
    );
  } catch {
    // Bỏ qua nếu trình duyệt chặn storage
  }
}
