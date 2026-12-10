import React from "react";
import { useNavigate } from "react-router-dom";
import { BrainCircuit, BarChart3 } from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { getDisplayUserName } from "@/features/auth/utils/userDisplay";
import styles from "./ManagerDashboardPage.module.scss";

export const ManagerDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const displayName = getDisplayUserName(user, "Quản lý cửa hàng");

  return (
    <div className={styles.container}>
      <div className={styles.heroCard}>
        <div>
          <span className={styles.badge}>
            Điều phối &amp; Hỗ trợ quyết định
          </span>
          <h1 className={styles.title}>
            Trung tâm Hỗ trợ Ra quyết định (Manager)
          </h1>
          <p className={styles.subtitle}>
            Xin chào, <strong>{displayName}</strong>. Theo dõi dự báo nhu cầu
            bán lẻ và duyệt các đề xuất nhập hàng tự động từ AI.
          </p>
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={() => navigate("/decision-ai")}
          >
            <BrainCircuit size={16} />
            <span>Duyệt gợi ý nhập hàng AI</span>
          </button>

          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={() => navigate("/reports")}
          >
            <BarChart3 size={16} />
            <span>Báo cáo</span>
          </button>
        </div>
      </div>
    </div>
  );
};
