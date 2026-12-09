import React from "react";
import { useAuth } from "../auth/hooks/useAuth";
import { RoleType } from "@pharmacy/shared";
import { AdminDashboardPage } from "./components/admin/AdminDashboardPage";
import { ManagerDashboardPage } from "./components/manager/ManagerDashboardPage";
import { StaffDashboardPage } from "./components/staff/StaffDashboardPage";

export const DashboardRouter: React.FC = () => {
  const { user } = useAuth();

  switch (user?.role) {
    case RoleType.ADMIN:
      return <AdminDashboardPage userName={user?.fullName} />;
    case RoleType.MANAGER:
      return <ManagerDashboardPage />;
    case RoleType.STAFF:
      return <StaffDashboardPage />;
    default:
      return <div>You are not authorized to view this page</div>;
  }
};
