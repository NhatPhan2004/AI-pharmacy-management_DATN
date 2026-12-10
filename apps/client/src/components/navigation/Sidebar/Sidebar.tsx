import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import {
  getDisplayUserName,
  getDisplayUserRole,
} from "../../../features/auth/utils/userDisplay";
import { NAVIGATION_ITEMS } from "../navigation.config";
import styles from "./Sidebar.module.scss";

export const Sidebar: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const currentRole =
    typeof user?.role === "string" ? user.role.toUpperCase() : "";

  const visibleItems = NAVIGATION_ITEMS.filter((item) =>
    item.roles.some((role) => String(role).toUpperCase() === currentRole),
  );

  const displayName = getDisplayUserName(user, "Tài khoản");
  const displayRole = getDisplayUserRole(user, "Nhân viên");

  const handleLogout = () => {
    if (typeof logout === "function") {
      logout();
    }
    navigate("/login", { replace: true });
  };

  return (
    <aside className={styles.sidebar}>
      <div className={styles.brand}>
        <h2>PharmAI</h2>
      </div>

      <nav className={styles.navMenu}>
        <ul className={styles.navList}>
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.key}>
                <NavLink
                  to={item.path}
                  className={({ isActive }) =>
                    `${styles.navLink} ${isActive ? styles.active : ""}`
                  }
                >
                  <Icon size={18} className={styles.icon} />
                  <span>{item.label}</span>
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className={styles.footer}>
        <div className={styles.userCard}>
          <div className={styles.userAvatar}>
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div className={styles.userMeta}>
            <div className={styles.userName} title={displayName}>
              {displayName}
            </div>
            <div className={styles.userRole}>{displayRole}</div>
          </div>
        </div>

        <button
          type="button"
          className={styles.logoutBtn}
          onClick={handleLogout}
        >
          <LogOut size={18} />
          <span>Đăng xuất</span>
        </button>
      </div>
    </aside>
  );
};
