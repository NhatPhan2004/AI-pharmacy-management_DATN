import { useState, type FormEvent } from "react";
import axios from "axios";
import { authApi } from "../api/auth.api";

export function useForgotPassword() {
  const [forgotUsername, setForgotUsername] = useState("");
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotMessage, setForgotMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleForgotPassword = async (
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();
    setForgotMessage(null);

    const username = forgotUsername.trim();
    const email = forgotEmail.trim();

    if (username.length < 3) {
      setForgotMessage("Tên đăng nhập phải có ít nhất 3 ký tự.");
      return;
    }

    if (!email) {
      setForgotMessage("Vui lòng nhập email của bạn.");
      return;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(email)) {
      setForgotMessage("Địa chỉ email không hợp lệ.");
      return;
    }

    setIsLoading(true);

    try {
      const res = await authApi.forgotPassword({ username, email });
      const payload = res as unknown as {
        message?: string;
        data?: { message?: string };
      };
      setForgotMessage(
        payload?.message ||
          payload?.data?.message ||
          "Yêu cầu khôi phục mật khẩu đã được xử lý.",
      );
    } catch (error: unknown) {
      if (axios.isAxiosError<{ message?: string | string[] }>(error)) {
        const msg = error.response?.data?.message;
        setForgotMessage(
          Array.isArray(msg)
            ? msg.join(", ")
            : typeof msg === "string"
              ? msg
              : "Không thể khôi phục mật khẩu. Vui lòng kiểm tra lại thông tin.",
        );
      } else {
        setForgotMessage(
          "Chức năng quên mật khẩu chưa kết nối được tới máy chủ.",
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  const resetForgotMessage = () => setForgotMessage(null);

  return {
    forgotUsername,
    setForgotUsername,
    forgotEmail,
    setForgotEmail,
    forgotMessage,
    isLoading,
    handleForgotPassword,
    resetForgotMessage,
  };
}
