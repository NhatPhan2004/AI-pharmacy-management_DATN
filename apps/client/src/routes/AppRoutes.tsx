import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import LoginPage from "@/features/auth/LoginPage";
import { MainLayout } from "@/layouts/MainLayout";
import { ProtectedRoute } from "./ProtectedRoute";
import { DashboardRouter } from "@/features/dashboard/DashboardRouter";
import { RoleType } from "@pharmacy/shared";
import { PharmacyManagementPage } from "@/features/inventory/page/PharmacyManagementPage";
import { InventoryWarehousePage } from "@/features/inventory/page/InventoryWarehousePage";
import { PosPage } from "@/features/pos/PosPage";
import { StaffManagementPage } from "@/features/users/StaffManagementPage";
import { CustomersPage } from "@/features/customers/CustomersPage";
import { AdminReportsPage } from "@/features/reports";
import { AdminSettingsPage } from "@/features/setting/AdminSettingsPage";
import { StaffAccountPage } from "@/features/account/StaffAccountPage";

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardRouter />} />

          <Route element={<ProtectedRoute allowedRoles={[RoleType.ADMIN]} />}>
            <Route path="/inventory" element={<InventoryWarehousePage />} />
            <Route path="/admin/staff" element={<StaffManagementPage />} />
          </Route>

          <Route
            element={
              <ProtectedRoute allowedRoles={[RoleType.ADMIN, RoleType.STAFF]} />
            }
          >
            <Route
              path="/admin/pharmacy"
              element={<PharmacyManagementPage />}
            />
            <Route path="/pos" element={<PosPage />} />
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/reports" element={<AdminReportsPage />} />
            <Route path="/settings" element={<AdminSettingsPage />} />
            <Route path="/profile" element={<StaffAccountPage />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={[RoleType.MANAGER]} />}>
            <Route
              path="/decision-ai"
              element={<div>Màn hình Duyệt Gợi ý Nhập Hàng AI</div>}
            />
          </Route>

          <Route
            path="/reports"
            element={<div>Báo cáo Doanh thu & Luân chuyển</div>}
          />
          <Route path="/settings" element={<div>Cài đặt hệ thống</div>} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
};
