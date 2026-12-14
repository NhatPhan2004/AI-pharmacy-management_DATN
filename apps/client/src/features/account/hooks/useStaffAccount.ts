import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import {
  getDisplayUserName,
  getDisplayUserRole,
} from "@/features/auth/utils/userDisplay";
import { getStoredPharmacySettings } from "../../setting/hooks/useAdminSettings";

export interface IStaffProfileForm {
  fullName: string;
  phone: string;
  shiftNote: string;
}

export interface IPasswordChangeForm {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

const STAFF_PROFILE_EXTRA_KEY = "pharmai_staff_profile_extra_v1";

function loadExtraProfile(userKey: string): {
  fullName?: string;
  phone?: string;
  shiftNote?: string;
} {
  try {
    const raw = localStorage.getItem(`${STAFF_PROFILE_EXTRA_KEY}_${userKey}`);
    if (!raw) return {};
    return JSON.parse(raw) as {
      fullName?: string;
      phone?: string;
      shiftNote?: string;
    };
  } catch {
    return {};
  }
}

function getAuthToken(): string {
  const keys = [
    "accessToken",
    "token",
    "authToken",
    "pharmai_token",
    "pharmai_access_token",
  ];
  for (const key of keys) {
    const val = localStorage.getItem(key);
    if (val && val.trim()) return val.trim();
  }
  return "";
}

export const useStaffAccount = () => {
  const { user } = useAuth();
  const extendedUser = user as
    | (typeof user & {
        id?: string;
        username?: string;
        email?: string;
        phone?: string;
        phoneNumber?: string;
      })
    | null;

  const userKey =
    extendedUser?.id ||
    extendedUser?.username ||
    extendedUser?.email ||
    "default_staff";

  const baseDisplayName = getDisplayUserName(user, "Nhân viên bán hàng");
  const displayRole = getDisplayUserRole(user, "STAFF");
  const usernameText = extendedUser?.username || extendedUser?.email || "staff";
  const emailText = extendedUser?.email || "Chưa cập nhật email";

  const [profileForm, setProfileForm] = useState<IStaffProfileForm>(() => {
    const extra = loadExtraProfile(userKey);
    const initialPhone =
      extra.phone || extendedUser?.phone || extendedUser?.phoneNumber || "";
    return {
      fullName: extra.fullName || baseDisplayName,
      phone: initialPhone,
      shiftNote: extra.shiftNote || "",
    };
  });

  useEffect(() => {
    let active = true;
    const extra = loadExtraProfile(userKey);
    const phoneFromUser =
      extra.phone || extendedUser?.phone || extendedUser?.phoneNumber || "";

    Promise.resolve().then(() => {
      if (!active) return;
      setProfileForm((prev) => ({
        fullName: extra.fullName || baseDisplayName,
        phone: phoneFromUser || prev.phone,
        shiftNote: extra.shiftNote ?? prev.shiftNote,
      }));
    });

    return () => {
      active = false;
    };
  }, [userKey, baseDisplayName, extendedUser]);

  const [passwordForm, setPasswordForm] = useState<IPasswordChangeForm>({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const pharmacySettings = getStoredPharmacySettings();

  useEffect(() => {
    if (!profileSuccess) return;
    const t = window.setTimeout(() => setProfileSuccess(null), 3000);
    return () => window.clearTimeout(t);
  }, [profileSuccess]);

  useEffect(() => {
    if (!passwordSuccess) return;
    const t = window.setTimeout(() => setPasswordSuccess(null), 3000);
    return () => window.clearTimeout(t);
  }, [passwordSuccess]);

  const updateProfileField = useCallback(
    <K extends keyof IStaffProfileForm>(
      key: K,
      value: IStaffProfileForm[K],
    ) => {
      setProfileError(null);
      setProfileSuccess(null);
      setProfileForm((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const updatePasswordField = useCallback(
    <K extends keyof IPasswordChangeForm>(
      key: K,
      value: IPasswordChangeForm[K],
    ) => {
      setPasswordError(null);
      setPasswordSuccess(null);
      setPasswordForm((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const saveProfile = useCallback(async () => {
    const trimmedName = profileForm.fullName.trim();
    if (!trimmedName) {
      setProfileError("Họ và tên hiển thị không được để trống.");
      return;
    }

    setIsSavingProfile(true);
    setProfileError(null);

    try {
      const normalized: IStaffProfileForm = {
        fullName: trimmedName,
        phone: profileForm.phone.trim(),
        shiftNote: profileForm.shiftNote.trim(),
      };

      localStorage.setItem(
        `${STAFF_PROFILE_EXTRA_KEY}_${userKey}`,
        JSON.stringify(normalized),
      );

      const rawAuthUser = localStorage.getItem("user");
      if (rawAuthUser) {
        try {
          const parsedUser = JSON.parse(rawAuthUser) as Record<string, unknown>;
          parsedUser.fullName = trimmedName;
          parsedUser.phone = normalized.phone;
          localStorage.setItem("user", JSON.stringify(parsedUser));
        } catch {
          // Bỏ qua nếu format user storage khác
        }
      }

      setProfileForm(normalized);
      setProfileSuccess("Đã cập nhật thông tin hồ sơ nhân viên.");
    } catch {
      setProfileError("Không thể lưu thông tin hồ sơ.");
    } finally {
      setIsSavingProfile(false);
    }
  }, [profileForm, userKey]);

  const submitPasswordChange = useCallback(async () => {
    if (!passwordForm.currentPassword.trim()) {
      setPasswordError("Vui lòng nhập mật khẩu hiện tại.");
      return;
    }
    if (passwordForm.newPassword.length < 6) {
      setPasswordError("Mật khẩu mới phải có ít nhất 6 ký tự.");
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError("Xác nhận mật khẩu mới không khớp.");
      return;
    }
    if (passwordForm.currentPassword === passwordForm.newPassword) {
      setPasswordError("Mật khẩu mới phải khác mật khẩu hiện tại.");
      return;
    }

    setIsChangingPassword(true);
    setPasswordError(null);

    try {
      const token = getAuthToken();
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const endpoints = [
        "/api/v1/auth/change-password",
        "/api/auth/change-password",
      ];

      let res: Response | null = null;
      for (const url of endpoints) {
        const attempt = await fetch(url, {
          method: "POST",
          headers,
          body: JSON.stringify({
            currentPassword: passwordForm.currentPassword,
            newPassword: passwordForm.newPassword,
          }),
        });
        res = attempt;
        if (attempt.status !== 404) break;
      }

      if (!res || !res.ok) {
        const errPayload = (await res?.json().catch(() => null)) as {
          message?: string | string[];
        } | null;
        const msg = Array.isArray(errPayload?.message)
          ? errPayload.message.join(", ")
          : errPayload?.message ||
            "Đổi mật khẩu thất bại. Kiểm tra lại mật khẩu hiện tại.";
        setPasswordError(msg);
        return;
      }

      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      setPasswordSuccess("Đổi mật khẩu thành công.");
    } catch {
      setPasswordError(
        "Không thể kết nối máy chủ để đổi mật khẩu. Vui lòng thử lại.",
      );
    } finally {
      setIsChangingPassword(false);
    }
  }, [passwordForm]);

  return {
    displayName: profileForm.fullName || baseDisplayName,
    displayRole,
    usernameText,
    emailText,
    pharmacySettings,

    profileForm,
    updateProfileField,
    saveProfile,
    isSavingProfile,
    profileError,
    profileSuccess,

    passwordForm,
    updatePasswordField,
    submitPasswordChange,
    isChangingPassword,
    passwordError,
    passwordSuccess,
  };
};
