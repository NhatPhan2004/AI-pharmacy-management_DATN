import React, { useState, useMemo } from "react";
import {
  Users,
  UserCheck,
  Repeat,
  CircleDollarSign,
  RefreshCw,
  UserPlus,
  Search,
  History,
} from "lucide-react";
import { useCustomers } from "./hooks/useCustomers";
import { CustomerFormModal } from "./components/CustomerFormModal";
import { CustomerHistoryModal } from "./components/CustomerHistoryModal";
import { ICustomer } from "./types/customer.types";
import styles from "./CustomersPage.module.scss";

function detectIsAdmin(): boolean {
  try {
    const raw =
      localStorage.getItem("user") ||
      localStorage.getItem("auth_user") ||
      localStorage.getItem("currentUser");
    if (!raw) return true;
    const parsed = JSON.parse(raw) as {
      role?: string | { name?: string };
      roleName?: string;
    };
    const roleStr =
      typeof parsed.role === "string"
        ? parsed.role
        : parsed.role?.name || parsed.roleName || "";
    const upper = roleStr.toUpperCase();
    return upper.includes("ADMIN") || upper.includes("QUẢN TRỊ");
  } catch {
    return true;
  }
}

export const CustomersPage: React.FC = () => {
  const isAdmin = useMemo(() => detectIsAdmin(), []);

  const {
    customers,
    stats,
    searchTerm,
    setSearchTerm,
    statusFilter,
    setStatusFilter,
    loading,
    submitting,
    errorMsg,
    noticeMsg,
    refetch,
    createCustomer,
    updateCustomer,
    toggleStatus,
    deleteCustomer,
  } = useCustomers(isAdmin);

  const [formOpen, setFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<ICustomer | null>(
    null,
  );
  const [historyCustomerId, setHistoryCustomerId] = useState<string | null>(
    null,
  );

  const openCreate = () => {
    setEditingCustomer(null);
    setFormOpen(true);
  };

  const openEdit = (customer: ICustomer) => {
    setEditingCustomer(customer);
    setFormOpen(true);
  };

  const handleDelete = async (customer: ICustomer) => {
    const ok = window.confirm(
      `Xóa khách hàng "${customer.full_name}"? Nếu đã có hóa đơn, hệ thống sẽ chuyển sang ngừng hoạt động.`,
    );
    if (!ok) return;
    await deleteCustomer(customer);
  };

  return (
    <div className={styles.pageWrap}>
      <div className={styles.topBar}>
        <div>
          <h2 className={styles.title}>
            {isAdmin
              ? "Quản lý Khách hàng (CRM)"
              : "Tra cứu Khách hàng & Lịch sử mua"}
          </h2>
          <p className={styles.subtitle}>
            {isAdmin
              ? "Quản lý hồ sơ khách hàng, ghi chú cơ địa/dị ứng, lịch sử đơn hàng và trạng thái hoạt động"
              : "Tra cứu nhanh khách hàng theo SĐT/tên, thêm khách mới và xem lịch sử mua để tư vấn"}
          </p>
        </div>

        <div className={styles.topActions}>
          <button
            type="button"
            onClick={refetch}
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
            <UserPlus size={15} />{" "}
            {isAdmin ? "Thêm khách hàng" : "+ Khách nhanh"}
          </button>
        </div>
      </div>

      <div className={styles.statsGrid}>
        <div className={`${styles.statCard} ${styles.cardTeal}`}>
          <div className={styles.statTop}>
            <div>
              <span className={styles.statLabel}>Tổng khách hàng</span>
              <strong className={styles.statValue}>{stats.total}</strong>
            </div>
            <div className={`${styles.statIcon} ${styles.iconTeal}`}>
              <Users size={20} />
            </div>
          </div>
          <div className={styles.statFoot}>Hồ sơ khách hàng nhà thuốc</div>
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
          <div className={styles.statFoot}>Sẵn sàng tra cứu tại quầy</div>
        </div>

        <div className={`${styles.statCard} ${styles.cardBlue}`}>
          <div className={styles.statTop}>
            <div>
              <span className={styles.statLabel}>Khách đã có đơn</span>
              <strong className={`${styles.statValue} ${styles.blueText}`}>
                {stats.returning}
              </strong>
            </div>
            <div className={`${styles.statIcon} ${styles.iconBlue}`}>
              <Repeat size={20} />
            </div>
          </div>
          <div className={styles.statFoot}>Có lịch sử giao dịch POS</div>
        </div>

        {isAdmin && (
          <div className={`${styles.statCard} ${styles.cardAmber}`}>
            <div className={styles.statTop}>
              <div>
                <span className={styles.statLabel}>Doanh thu tích lũy</span>
                <strong className={`${styles.statValue} ${styles.warnText}`}>
                  {stats.totalRevenue.toLocaleString("vi-VN")} đ
                </strong>
              </div>
              <div className={`${styles.statIcon} ${styles.iconAmber}`}>
                <CircleDollarSign size={20} />
              </div>
            </div>
            <div className={styles.statFoot}>Tổng giá trị đơn gắn khách</div>
          </div>
        )}
      </div>

      <div className={styles.filterBar}>
        <div className={styles.searchWrap}>
          <Search size={16} className={styles.searchIcon} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm theo tên khách hàng, SĐT, địa chỉ hoặc ghi chú..."
            className={styles.searchInput}
          />
        </div>

        {isAdmin && (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={styles.selectFilter}
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang hoạt động</option>
            <option value="INACTIVE">Ngừng hoạt động</option>
          </select>
        )}
      </div>

      {errorMsg && <div className={styles.alertError}>{errorMsg}</div>}
      {noticeMsg && <div className={styles.alertSuccess}>{noticeMsg}</div>}

      <div className={styles.tableCard}>
        {loading ? (
          <div className={styles.emptyState}>
            Đang tải danh sách khách hàng...
          </div>
        ) : customers.length === 0 ? (
          <div className={styles.emptyState}>Không có khách hàng phù hợp.</div>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Khách hàng</th>
                <th>SĐT</th>
                <th>Ghi chú / Cơ địa</th>
                <th>Số đơn</th>
                {isAdmin && <th>Chi tiêu</th>}
                {isAdmin && <th>Trạng thái</th>}
                <th className={styles.thRight}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id}>
                  <td>
                    <div className={styles.boldCell}>{c.full_name}</div>
                    {c.address && (
                      <div className={styles.subCell}>{c.address}</div>
                    )}
                  </td>
                  <td>{c.phone || "—"}</td>
                  <td>{c.note || "—"}</td>
                  <td>
                    <span className={styles.countChip}>
                      {c.orderCount ?? 0}
                    </span>
                  </td>
                  {isAdmin && (
                    <td className={styles.boldCell}>
                      {Number(c.totalSpent ?? 0).toLocaleString("vi-VN")} đ
                    </td>
                  )}
                  {isAdmin && (
                    <td>
                      <span
                        className={
                          c.is_active ? styles.badgeActive : styles.badgeLocked
                        }
                      >
                        {c.is_active ? "Hoạt động" : "Ngừng"}
                      </span>
                    </td>
                  )}
                  <td className={styles.tdRight}>
                    <div className={styles.rowActions}>
                      <button
                        type="button"
                        onClick={() => setHistoryCustomerId(c.id)}
                        className={styles.btnHistory}
                      >
                        <History size={13} /> Lịch sử
                      </button>

                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
                            className={styles.btnEdit}
                          >
                            Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => void toggleStatus(c)}
                            className={styles.btnToggle}
                            disabled={submitting}
                          >
                            {c.is_active ? "Khóa" : "Mở"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(c)}
                            className={styles.btnDelete}
                            disabled={submitting}
                          >
                            Xóa
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <CustomerFormModal
        open={formOpen}
        editingCustomer={editingCustomer}
        isAdmin={isAdmin}
        submitting={submitting}
        onClose={() => setFormOpen(false)}
        onCreate={createCustomer}
        onUpdate={updateCustomer}
      />

      <CustomerHistoryModal
        customerId={historyCustomerId}
        onClose={() => setHistoryCustomerId(null)}
      />
    </div>
  );
};
