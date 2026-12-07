import React, { useState } from "react";
import {
  Users,
  UserCheck,
  UserX,
  Stethoscope,
  RefreshCw,
  UserPlus,
  Search,
  ShieldCheck,
} from "lucide-react";
import { useStaffUsers } from "./hooks/useStaffUsers";
import { StaffFormModal } from "./components/StaffFormModal";
import { IStaffUser } from "./types/user.types";
import styles from "./StaffManagementPage.module.scss";

function getRoleBadgeClass(roleLabel: string): string {
  const upper = roleLabel.toUpperCase();
  if (upper.includes("ADMIN") || upper.includes("QUẢN TRỊ")) {
    return styles.roleAdmin;
  }
  if (upper.includes("MANAGER") || upper.includes("QUẢN LÝ")) {
    return styles.roleManager;
  }
  return styles.roleStaff;
}

export const StaffManagementPage: React.FC = () => {
  const {
    users,
    roles,
    stats,
    searchTerm,
    setSearchTerm,
    roleFilter,
    setRoleFilter,
    statusFilter,
    setStatusFilter,
    loading,
    submitting,
    errorMsg,
    noticeMsg,
    refetch,
    createStaff,
    updateStaff,
    toggleStatus,
    deleteStaff,
  } = useStaffUsers();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<IStaffUser | null>(null);

  const openCreate = () => {
    setEditingUser(null);
    setModalOpen(true);
  };

  const openEdit = (user: IStaffUser) => {
    setEditingUser(user);
    setModalOpen(true);
  };

  const handleDelete = async (user: IStaffUser) => {
    const ok = window.confirm(
      `Xóa tài khoản "${user.full_name}" (${user.username})? Nếu tài khoản đã có giao dịch, hệ thống sẽ tự chuyển sang khóa hoạt động.`,
    );
    if (!ok) return;
    await deleteStaff(user);
  };

  return (
    <div className={styles.pageWrap}>
      <div className={styles.topBar}>
        <div>
          <h2 className={styles.title}>Quản lý Nhân sự & Phân quyền</h2>
          <p className={styles.subtitle}>
            Quản lý tài khoản Quản trị viên, Quản lý cửa hàng, Dược sĩ bán lẻ và
            trạng thái hoạt động
          </p>
        </div>

        <div className={styles.topActions}>
          <button
            type="button"
            onClick={() => void refetch()}
            className={styles.secondaryBtn}
            disabled={loading || submitting}
          >
            <RefreshCw size={15} /> Làm mới
          </button>
          <button
            type="button"
            onClick={openCreate}
            className={styles.primaryBtn}
            disabled={submitting}
          >
            <UserPlus size={15} /> Thêm nhân viên
          </button>
        </div>
      </div>

      <div className={styles.statsGrid}>
        <div className={`${styles.statCard} ${styles.cardTeal}`}>
          <div className={styles.statTop}>
            <div>
              <span className={styles.statLabel}>Tổng tài khoản</span>
              <strong className={styles.statValue}>{stats.total}</strong>
            </div>
            <div className={`${styles.statIcon} ${styles.iconTeal}`}>
              <Users size={20} />
            </div>
          </div>
          <div className={styles.statFoot}>Toàn bộ nhân sự trên hệ thống</div>
        </div>

        <div className={`${styles.statCard} ${styles.cardEmerald}`}>
          <div className={styles.statTop}>
            <div>
              <span className={styles.statLabel}>Đang hoạt động</span>
              <strong className={`${styles.statValue} ${styles.okText}`}>
                {stats.active}
              </strong>
            </div>
            <div className={`${styles.statIcon} ${styles.iconEmerald}`}>
              <UserCheck size={20} />
            </div>
          </div>
          <div className={styles.statFoot}>Được phép đăng nhập & thao tác</div>
        </div>

        <div className={`${styles.statCard} ${styles.cardAmber}`}>
          <div className={styles.statTop}>
            <div>
              <span className={styles.statLabel}>Đang khóa</span>
              <strong className={`${styles.statValue} ${styles.warnText}`}>
                {stats.inactive}
              </strong>
            </div>
            <div className={`${styles.statIcon} ${styles.iconAmber}`}>
              <UserX size={20} />
            </div>
          </div>
          <div className={styles.statFoot}>Tạm ngưng quyền truy cập</div>
        </div>

        <div className={`${styles.statCard} ${styles.cardBlue}`}>
          <div className={styles.statTop}>
            <div>
              <span className={styles.statLabel}>Dược sĩ bán lẻ</span>
              <strong className={`${styles.statValue} ${styles.blueText}`}>
                {stats.staffCount}
              </strong>
            </div>
            <div className={`${styles.statIcon} ${styles.iconBlue}`}>
              <Stethoscope size={20} />
            </div>
          </div>
          <div className={styles.statFoot}>Nhân sự trực quầy bán hàng POS</div>
        </div>
      </div>

      <div className={styles.filterBar}>
        <div className={styles.searchWrap}>
          <Search size={16} className={styles.searchIcon} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm theo họ tên, username hoặc SĐT..."
            className={styles.searchInput}
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className={styles.selectFilter}
        >
          <option value="ALL">Tất cả vai trò</option>
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={styles.selectFilter}
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="ACTIVE">Đang hoạt động</option>
          <option value="INACTIVE">Đã khóa</option>
        </select>
      </div>

      {errorMsg && <div className={styles.alertError}>{errorMsg}</div>}
      {noticeMsg && <div className={styles.alertSuccess}>{noticeMsg}</div>}

      <div className={styles.tableCard}>
        {loading ? (
          <div className={styles.emptyState}>
            Đang tải danh sách nhân viên...
          </div>
        ) : users.length === 0 ? (
          <div className={styles.emptyState}>Không có nhân viên phù hợp.</div>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Họ và tên</th>
                <th>Username</th>
                <th>SĐT</th>
                <th>Vai trò</th>
                <th>Trạng thái</th>
                <th>Ngày tạo</th>
                <th className={styles.thRight}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const roleLabel = (
                  u.roleName ||
                  u.role?.name ||
                  "DƯỢC SĨ BÁN LẺ"
                ).toUpperCase();
                return (
                  <tr key={u.id}>
                    <td className={styles.boldCell}>{u.full_name}</td>
                    <td>
                      <code className={styles.usernameChip}>{u.username}</code>
                    </td>
                    <td>{u.phone || "—"}</td>
                    <td>
                      <span
                        className={`${styles.roleBadge} ${getRoleBadgeClass(roleLabel)}`}
                      >
                        <ShieldCheck size={12} /> {roleLabel}
                      </span>
                    </td>
                    <td>
                      <span
                        className={
                          u.is_active ? styles.badgeActive : styles.badgeLocked
                        }
                      >
                        <span className={styles.statusDot} />
                        {u.is_active ? "Hoạt động" : "Đã khóa"}
                      </span>
                    </td>
                    <td>
                      {u.created_at
                        ? new Date(u.created_at).toLocaleDateString("vi-VN")
                        : "—"}
                    </td>
                    <td className={styles.tdRight}>
                      <div className={styles.rowActions}>
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          className={styles.btnEdit}
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleStatus(u)}
                          className={styles.btnToggle}
                          disabled={submitting}
                        >
                          {u.is_active ? "Khóa" : "Mở khóa"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(u)}
                          className={styles.btnDelete}
                          disabled={submitting}
                        >
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <StaffFormModal
        key={`${editingUser?.id ?? "new"}-${modalOpen ? "open" : "closed"}`}
        open={modalOpen}
        editingUser={editingUser}
        roles={roles}
        submitting={submitting}
        onClose={() => setModalOpen(false)}
        onCreate={createStaff}
        onUpdate={updateStaff}
      />
    </div>
  );
};
