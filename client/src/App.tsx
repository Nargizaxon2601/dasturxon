import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./lib/auth";
import LoginPage from "./pages/LoginPage";
import HomePage from "./pages/HomePage";
import AdminLayout from "./admin/AdminLayout";
import DashboardPage from "./admin/pages/DashboardPage";
import BranchesPage from "./admin/pages/BranchesPage";
import PlaceholderPage from "./admin/pages/PlaceholderPage";
import UsersPage from "./admin/pages/UsersPage";
import RolesPage from "./admin/pages/RolesPage";
import SecurityPage from "./admin/pages/SecurityPage";
import SettingsPage from "./admin/pages/SettingsPage";
import LogPage from "./admin/pages/LogPage";
import CatalogPage from "./admin/pages/CatalogPage";
import LicensePage from "./admin/pages/LicensePage";
import IntegrationsPage from "./admin/pages/IntegrationsPage";
import BackupPage from "./admin/pages/BackupPage";

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return null;
  const home = user?.role === "admin" ? "/admin" : "/";
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={home} replace /> : <LoginPage />} />
      <Route path="/admin" element={user?.role === "admin" ? <AdminLayout /> : <Navigate to={user ? "/" : "/login"} replace />}>
        <Route index element={<DashboardPage />} />
        <Route path="branches" element={<BranchesPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="roles" element={<RolesPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="backup" element={<BackupPage />} />
        <Route path="catalog" element={<CatalogPage />} />
        <Route path="integrations" element={<IntegrationsPage />} />
        <Route path="license" element={<LicensePage />} />
        <Route path="log" element={<LogPage />} />
        <Route path="security" element={<SecurityPage />} />
        <Route path="*" element={<PlaceholderPage />} />
      </Route>
      <Route path="/" element={!user ? <Navigate to="/login" replace /> : user.role === "admin" ? <Navigate to="/admin" replace /> : <HomePage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
