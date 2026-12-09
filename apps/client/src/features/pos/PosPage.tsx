import React, { useState, useCallback, useEffect } from "react";
import type { IPosOrderResponse } from "@pharmacy/shared";
import { usePosCatalog } from "./hooks/usePosCatalog";
import { usePosCheckout } from "./hooks/usePosCheckout";
import { usePosOrderHistory } from "./hooks/usePosOrderHistory";
import { PosProductSearch } from "./components/PosProductSearch";
import { PosCartPanel } from "./components/PosCartPanel";
import { PosReceiptModal } from "./components/PosReceiptModal";
import { PosSalesStatsCards } from "./components/PosSalesStatsCards";
import { PosOrdersTable } from "./components/PosOrdersTable";
import { PosAdminInsightsGrid } from "./components/PosAdminInsightsGrid";
import styles from "./PosPage.module.scss";
import { customersApi } from "../customers/api/customers.api";
import type { ICustomer } from "../customers/types/customer.types";

function parseRoleFromToken(token?: string | null): string | null {
  if (!token) return null;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const decoded = JSON.parse(atob(base64)) as {
      role?: string;
      user?: { role?: string };
    };
    return decoded?.role || decoded?.user?.role || null;
  } catch {
    return null;
  }
}

function getCurrentUserRole(): string {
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
        role?: string;
        user?: { role?: string };
        data?: { role?: string; user?: { role?: string } };
      };
      const found =
        parsed?.role ||
        parsed?.user?.role ||
        parsed?.data?.role ||
        parsed?.data?.user?.role;
      if (found) return String(found).toUpperCase();
    } catch {
      // bỏ qua nếu không phải JSON
    }
  }

  const directRole =
    localStorage.getItem("role") || sessionStorage.getItem("role");
  if (directRole) return String(directRole).toUpperCase();

  const tokenRole = parseRoleFromToken(
    localStorage.getItem("accessToken") ||
      localStorage.getItem("token") ||
      sessionStorage.getItem("accessToken"),
  );
  if (tokenRole) return String(tokenRole).toUpperCase();

  return "STAFF";
}

export const PosPage: React.FC = () => {
  const role = getCurrentUserRole();
  const isAdmin = role === "ADMIN";

  const [lastOrder, setLastOrder] = useState<IPosOrderResponse | null>(null);

  const history = usePosOrderHistory(isAdmin);
  const catalog = usePosCatalog();

  const handleOrderSuccess = useCallback(
    (order: IPosOrderResponse) => {
      setLastOrder(order);
      void catalog.refetchCatalog();
    },
    [catalog],
  );

  const checkout = usePosCheckout(handleOrderSuccess);

  const [customerSuggestions, setCustomerSuggestions] = useState<ICustomer[]>(
    [],
  );
  const [dismissedQuery, setDismissedQuery] = useState<string | null>(null);

  const customerQuery =
    checkout.customerPhone.trim() ||
    (checkout.customerName.trim() && checkout.customerName.trim() !== "Khách lẻ"
      ? checkout.customerName.trim()
      : "");

  const shouldShowSuggestions =
    Boolean(customerQuery) &&
    customerQuery !== dismissedQuery &&
    customerSuggestions.length > 0;

  useEffect(() => {
    if (!customerQuery || customerQuery === dismissedQuery) {
      return;
    }

    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const list = await customersApi.getCustomers({
          search: customerQuery,
          status: "ACTIVE",
        });
        if (!active) return;
        setCustomerSuggestions(list.slice(0, 6));
      } catch {
        if (active) setCustomerSuggestions([]);
      }
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [customerQuery, dismissedQuery]);

  const handleSelectExistingCustomer = useCallback(
    (customer: ICustomer) => {
      checkout.setCustomerName(customer.full_name);
      if (customer.phone) {
        checkout.setCustomerPhone(customer.phone);
      }
      setCustomerSuggestions([]);
      setDismissedQuery(customer.phone || customer.full_name);
    },
    [checkout],
  );

  if (isAdmin) {
    return (
      <div className={styles.adminContainer}>
        <div className={styles.adminHeader}>
          <div>
            <h2 className={styles.pageTitle}>
              Quản Trị Bán Hàng & Lịch Sử Đơn POS
            </h2>
            <p className={styles.pageSubtitle}>
              Giám sát doanh thu, đối soát nhân viên & phương thức thanh toán,
              kiểm tra vết trừ lô FEFO
            </p>
          </div>
        </div>

        <PosSalesStatsCards stats={history.stats} />

        <PosOrdersTable
          orders={history.orders}
          loading={history.loading}
          searchTerm={history.searchTerm}
          onSearchChange={history.setSearchTerm}
          paymentFilter={history.paymentFilter}
          onPaymentFilterChange={history.setPaymentFilter}
          staffFilter={history.staffFilter}
          onStaffFilterChange={history.setStaffFilter}
          staffOptions={history.staffOptions}
          onRefresh={history.refetchOrders}
          onExportCsv={history.exportOrdersCsv}
          selectedOrder={history.selectedOrder}
          onSelectOrder={history.setSelectedOrder}
        />

        <PosAdminInsightsGrid
          staffSummary={history.staffSummary}
          topProducts={history.topProducts}
        />
      </div>
    );
  }

  return (
    <div className={styles.posContainer}>
      <div className={styles.catalogPanel}>
        <PosReceiptModal order={lastOrder} onClose={() => setLastOrder(null)} />
        <PosProductSearch
          products={catalog.products}
          searchTerm={catalog.searchTerm}
          onSearchChange={catalog.setSearchTerm}
          loading={catalog.loading}
          onRefresh={catalog.refetchCatalog}
          onSelectProduct={checkout.addProductToCart}
        />
      </div>

      <PosCartPanel
        cart={checkout.cart}
        customerName={checkout.customerName}
        customerPhone={checkout.customerPhone}
        paymentMethod={checkout.paymentMethod}
        note={checkout.note}
        prescriptionForm={checkout.prescriptionForm}
        totalAmount={checkout.totalAmount}
        hasStockConflict={checkout.hasStockConflict}
        hasPrescriptionItems={checkout.hasPrescriptionItems}
        isPrescriptionReady={checkout.isPrescriptionReady}
        submitting={checkout.submitting}
        errorMsg={checkout.errorMsg}
        onCustomerNameChange={(val) => {
          setDismissedQuery(null);
          checkout.setCustomerName(val);
        }}
        onCustomerPhoneChange={(val) => {
          setDismissedQuery(null);
          checkout.setCustomerPhone(val);
        }}
        onPaymentMethodChange={checkout.setPaymentMethod}
        onNoteChange={checkout.setNote}
        onPrescriptionChange={checkout.setPrescriptionForm}
        onUpdateUnit={checkout.updateLineUnit}
        onUpdateQuantity={checkout.updateLineQuantity}
        onRemoveLine={checkout.removeLine}
        onCheckout={checkout.submitOrder}
        customerSuggestions={shouldShowSuggestions ? customerSuggestions : []}
        onSelectCustomer={handleSelectExistingCustomer}
      />
    </div>
  );
};
