export interface AuthUserLike {
  fullName?: string;
  full_name?: string;
  name?: string;
  username?: string;
  email?: string;
  role?: string | { name?: string };
}

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Quản trị viên",
  MANAGER: "Quản lý cửa hàng",
  STAFF: "Nhân viên bán hàng",
};

export function getDisplayUserName(
  user: AuthUserLike | null | undefined,
  fallback = "Tài khoản",
): string {
  if (!user) return fallback;

  const candidate =
    user.fullName ||
    user.full_name ||
    user.name ||
    user.username ||
    (typeof user.email === "string" ? user.email.split("@")[0] : "");

  const trimmed = String(candidate || "").trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

export function getDisplayUserRole(
  user: AuthUserLike | null | undefined,
  fallback = "STAFF",
): string {
  if (!user?.role) return ROLE_LABELS[fallback] || fallback;

  const rawRole =
    typeof user.role === "string" ? user.role : user.role?.name || "";
  const normalized = rawRole.trim().toUpperCase();

  return ROLE_LABELS[normalized] || rawRole || fallback;
}
