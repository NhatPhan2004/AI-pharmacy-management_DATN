import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import LoginPage from "@/features/auth/LoginPage";
import { MainLayout } from "@/layouts/MainLayout";
import { ProtectedRoute } from "./ProtectedRoute";
import { DashboardRouter } from "@/features/dashboard/DashboardRouter";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { RoleType } from "@pharmacy/shared";
import { PharmacyManagementPage } from "@/features/inventory/page/PharmacyManagementPage";
import { InventoryWarehousePage } from "@/features/inventory/page/InventoryWarehousePage";
import { PosPage } from "@/features/pos/PosPage";
import { StaffManagementPage } from "@/features/users/StaffManagementPage";
import { CustomersPage } from "@/features/customers/CustomersPage";
import { AdminReportsPage } from "@/features/reports";
import { AdminSettingsPage } from "@/features/setting/AdminSettingsPage";
import { StaffAccountPage } from "@/features/account/StaffAccountPage";
import { ManagerDecisionPage } from "@/features/decision/components/ManagerDecisionPage";
import { ManagerReportsPage } from "@/features/decision/components/ManagerReportsPage";
import { AdminAiAnalyticsPage } from "@/features/analytics/AdminAiAnalyticsPage";
import { ManagerSettingsPage } from "@/features/decision/components/ManagerSettingsPage";

export const AppRoutes: React.FC = () => {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardRouter />} />

          {/* ADMIN routes */}
          <Route element={<ProtectedRoute allowedRoles={[RoleType.ADMIN]} />}>
            <Route path="/inventory" element={<InventoryWarehousePage />} />
            <Route path="/admin/staff" element={<StaffManagementPage />} />
            <Route path="/analytics/ai" element={<AdminAiAnalyticsPage />} />
          </Route>

          {/* ADMIN & STAFF routes */}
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
          </Route>

          {/* STAFF account route */}
          <Route element={<ProtectedRoute allowedRoles={[RoleType.STAFF]} />}>
            <Route path="/profile" element={<StaffAccountPage />} />
          </Route>

          {/* MANAGER routes */}
          <Route element={<ProtectedRoute allowedRoles={[RoleType.MANAGER]} />}>
            <Route path="/decision-ai" element={<ManagerDecisionPage />} />
          </Route>

          {/* Shared /reports route theo role (ADMIN & MANAGER) */}
          <Route
            element={
              <ProtectedRoute
                allowedRoles={[RoleType.ADMIN, RoleType.MANAGER]}
              />
            }
          >
            <Route
              path="/reports"
              element={
                user?.role === RoleType.MANAGER ? (
                  <ManagerReportsPage />
                ) : (
                  <AdminReportsPage />
                )
              }
            />
            <Route
              path="/settings"
              element={
                user?.role === RoleType.MANAGER ? (
                  <ManagerSettingsPage />
                ) : (
                  <AdminSettingsPage />
                )
              }
            />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
};
