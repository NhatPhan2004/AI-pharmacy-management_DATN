import React, { useMemo } from "react";
import { usePharmacyOverview } from "../hooks/usePharmacyOverview";
import { usePharmacyModals } from "../hooks/usePharmacyModals";
import { PharmacyMetricsCards } from "../components/PharmacyMetricsCards";
import { PharmacyToolbar } from "../components/PharmacyToolbar";
import { PharmacyTable } from "../components/PharmacyTable";
import { BatchListModal } from "../components/BatchListModal";
import { CreateProductModal } from "../components/CreateProductModal";
import { EditProductModal } from "../components/EditProductModal";
import { ConfirmDeleteModal } from "../components/ConfirmDeleteModal";
import styles from "./PharmacyManagement.module.scss";

function getCurrentRole(): string {
  const keys = [
    "user",
    "currentUser",
    "authUser",
    "auth_user",
    "profile",
    "auth",
  ];
  for (const key of keys) {
    try {
      const raw = localStorage.getItem(key) || sessionStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as {
        role?: string | { name?: string };
        user?: { role?: string | { name?: string } };
      };
      const rawRole = parsed?.role ?? parsed?.user?.role ?? "";
      const roleStr =
        typeof rawRole === "string" ? rawRole : rawRole?.name || "";
      if (roleStr) return roleStr.toUpperCase();
    } catch {
      // bỏ qua nếu không phải JSON
    }
  }
  const direct = localStorage.getItem("role") || sessionStorage.getItem("role");
  return (direct || "STAFF").toUpperCase();
}

export const PharmacyManagementPage: React.FC = () => {
  const role = useMemo(() => getCurrentRole(), []);
  const isStaff =
    role === "STAFF" ||
    role.includes("DƯỢC SĨ") ||
    role.includes("BÁN LẺ") ||
    role.includes("BÁN HÀNG");

  const {
    products,
    categories,
    metrics,
    loading,
    searchTerm,
    setSearchTerm,
    selectedCategoryId,
    setSelectedCategoryId,
    statusFilter,
    setStatusFilter,
    fetchOverview,
  } = usePharmacyOverview();

  const {
    batchModalProduct,
    setBatchModalProduct,
    editModalProduct,
    setEditModalProduct,
    deleteModalProduct,
    setDeleteModalProduct,
    isCreateOpen,
    setIsCreateOpen,
    isDeleting,
    handleConfirmDelete,
  } = usePharmacyModals(() => void fetchOverview());

  return (
    <div className={styles.container}>
      <div className={styles.pageHeader}>
        <h1 className={styles.title}>
          {isStaff
            ? "Danh Mục Thuốc & Tra Cứu Tồn Kho FEFO"
            : "Quản Lý Danh Mục Thuốc"}
        </h1>
        <p className={styles.subtitle}>
          {isStaff
            ? "Tra cứu thông tin dược phẩm, đơn vị quy đổi, giá bán lẻ và chi tiết lô hạn dùng FEFO tại quầy"
            : "Theo dõi danh mục dược phẩm, hệ số quy đổi đơn vị và cảnh báo tồn kho FEFO"}
        </p>
      </div>

      <PharmacyMetricsCards metrics={metrics} />

      <div className={styles.tableCard}>
        <PharmacyToolbar
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          selectedCategoryId={selectedCategoryId}
          onSelectCategory={setSelectedCategoryId}
          categories={categories}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          onRefresh={() => void fetchOverview()}
          onOpenCreate={() => {
            if (!isStaff) setIsCreateOpen(true);
          }}
          readOnly={isStaff}
        />

        <PharmacyTable
          products={products}
          loading={loading}
          readOnly={isStaff}
          onOpenBatch={setBatchModalProduct}
          onOpenEdit={(item) => {
            if (!isStaff) setEditModalProduct(item);
          }}
          onOpenDelete={(item) => {
            if (!isStaff) setDeleteModalProduct(item);
          }}
        />
      </div>

      <BatchListModal
        product={batchModalProduct}
        onClose={() => setBatchModalProduct(null)}
      />

      {!isStaff && (
        <>
          <CreateProductModal
            isOpen={isCreateOpen}
            onClose={() => setIsCreateOpen(false)}
            onSuccess={() => {
              setIsCreateOpen(false);
              void fetchOverview();
            }}
          />

          <EditProductModal
            product={editModalProduct}
            onClose={() => setEditModalProduct(null)}
            onSuccess={() => {
              setEditModalProduct(null);
              void fetchOverview();
            }}
          />

          <ConfirmDeleteModal
            isOpen={!!deleteModalProduct}
            drugName={deleteModalProduct?.name || ""}
            sku={deleteModalProduct?.sku || ""}
            isDeleting={isDeleting}
            onConfirm={handleConfirmDelete}
            onClose={() => setDeleteModalProduct(null)}
          />
        </>
      )}
    </div>
  );
};
