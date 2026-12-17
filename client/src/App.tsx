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
import ManagerLayout from "./manager/ManagerLayout";
import MDashboard from "./manager/pages/DashboardPage";
import MSummary from "./manager/pages/SummaryPage";
import MOrders from "./manager/pages/OrdersPage";
import MTables from "./manager/pages/TablesPage";
import MStock from "./manager/pages/StockPage";
import MStaff from "./manager/pages/StaffPage";
import MCrm from "./manager/pages/CrmPage";
import MFinance from "./manager/pages/FinancePage";
import MReports from "./manager/pages/ReportsPage";
import MSchedule from "./manager/pages/SchedulePage";
import MTasks from "./manager/pages/TasksPage";
import MNotifications from "./manager/pages/NotificationsPage";
import { BookOpen, Tag } from "lucide-react";
import PosPage from "./cashier/PosPage";
import * as CP from "./cashier/pages";
import * as KP from "./kitchen/pages";
import * as SP from "./store/pages";
import * as WP from "./waiter/pages";
import * as CR from "./courier/pages";
import * as CU from "./customer/pages";

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return null;
  const home = user?.role === "admin" ? "/admin" : user?.role === "manager" ? "/manager" : user?.role === "cashier" ? "/cashier" : user?.role === "kitchen" ? "/kitchen" : user?.role === "storekeeper" ? "/store" : user?.role === "waiter" ? "/waiter" : user?.role === "courier" ? "/courier" : user?.role === "customer" ? "/client" : "/";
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
      <Route path="/manager" element={user?.role === "manager" ? <ManagerLayout /> : <Navigate to={user ? "/" : "/login"} replace />}>
        <Route index element={<MDashboard />} />
        <Route path="summary" element={<MSummary />} />
        <Route path="orders" element={<MOrders />} />
        <Route path="tables" element={<MTables />} />
        <Route path="menu" element={<CatalogPage key="menu" icon={<BookOpen />} title="manager.menu.menu" />} />
        <Route path="stock" element={<MStock />} />
        <Route path="staff" element={<MStaff />} />
        <Route path="crm" element={<MCrm />} />
        <Route path="promos" element={<CatalogPage key="promos" initialTab="promos" icon={<Tag />} title="manager.menu.promos" />} />
        <Route path="finance" element={<MFinance />} />
        <Route path="reports" element={<MReports />} />
        <Route path="schedule" element={<MSchedule />} />
        <Route path="tasks" element={<MTasks />} />
        <Route path="notifications" element={<MNotifications />} />
        <Route path="*" element={<Navigate to="/manager" replace />} />
      </Route>
      <Route path="/cashier" element={user?.role === "cashier" ? <ManagerLayout cashier /> : <Navigate to={user ? "/" : "/login"} replace />}>
        <Route index element={<PosPage />} />
        <Route path="history" element={<CP.HistoryPage key="h" />} />
        <Route path="tables" element={<MTables />} />
        <Route path="payments" element={<CP.PaymentsPage />} />
        <Route path="receipts" element={<CP.HistoryPage key="r" paidOnly />} />
        <Route path="refund" element={<CP.RefundPage />} />
        <Route path="promos" element={<CP.PromosPage />} />
        <Route path="customers" element={<CP.CustomersPage />} />
        <Route path="report" element={<CP.ReportPage />} />
        <Route path="shift" element={<CP.ShiftPage />} />
        <Route path="settings" element={<CP.SettingsPage />} />
        <Route path="*" element={<Navigate to="/cashier" replace />} />
      </Route>
      <Route path="/kitchen" element={user?.role === "kitchen" ? <ManagerLayout kitchen /> : <Navigate to={user ? "/" : "/login"} replace />}>
        <Route index element={<KP.KitchenDashboard />} />
        <Route path="orders" element={<KP.KitchenOrders key="o" />} />
        <Route path="preparing" element={<KP.KitchenOrders key="p" only="preparing" />} />
        <Route path="ready" element={<KP.KitchenOrders key="r" only="ready" />} />
        <Route path="dishes" element={<KP.DishesPage key="d" mode="list" />} />
        <Route path="recipes" element={<KP.RecipesPage />} />
        <Route path="times" element={<KP.DishesPage key="t" mode="times" />} />
        <Route path="supply" element={<KP.SupplyPage />} />
        <Route path="report" element={<KP.KReportPage />} />
        <Route path="messages" element={<KP.MessagesPage />} />
        <Route path="settings" element={<KP.KSettingsPage />} />
        <Route path="*" element={<Navigate to="/kitchen" replace />} />
      </Route>
      <Route path="/store" element={user?.role === "storekeeper" ? <ManagerLayout store /> : <Navigate to={user ? "/" : "/login"} replace />}>
        <Route index element={<SP.StoreDashboard />} />
        <Route path="stock" element={<SP.StockPage />} />
        <Route path="in" element={<SP.MovePage key="in" type="in" />} />
        <Route path="out" element={<SP.MovePage key="out" type="out" />} />
        <Route path="inventory" element={<SP.InventoryPage />} />
        <Route path="suppliers" element={<SP.SuppliersPage />} />
        <Route path="orders" element={<SP.OrdersPage />} />
        <Route path="history" element={<SP.HistoryPage />} />
        <Route path="report" element={<SP.StoreReportPage />} />
        <Route path="alerts" element={<SP.AlertsPage />} />
        <Route path="settings" element={<SP.StoreSettingsPage />} />
        <Route path="*" element={<Navigate to="/store" replace />} />
      </Route>
      <Route path="/waiter" element={user?.role === "waiter" ? <ManagerLayout waiter /> : <Navigate to={user ? "/" : "/login"} replace />}>
        <Route index element={<WP.WaiterDashboard />} />
        <Route path="tables" element={<WP.TablesPage />} />
        <Route path="orders" element={<WP.OrdersPage />} />
        <Route path="mytable" element={<WP.MyTablePage />} />
        <Route path="menu" element={<WP.MenuPage />} />
        <Route path="history" element={<WP.HistoryPage />} />
        <Route path="bill" element={<WP.BillPage />} />
        <Route path="calls" element={<WP.CallsPage />} />
        <Route path="messages" element={<WP.MessagesPage />} />
        <Route path="settings" element={<WP.WaiterSettingsPage />} />
        <Route path="*" element={<Navigate to="/waiter" replace />} />
      </Route>
      <Route path="/courier" element={user?.role === "courier" ? <ManagerLayout courier /> : <Navigate to={user ? "/" : "/login"} replace />}>
        <Route index element={<CR.CourierDashboard />} />
        <Route path="mine" element={<CR.ListPage key="m" />} />
        <Route path="fresh" element={<CR.ListPage key="f" fresh />} />
        <Route path="history" element={<CR.HistoryPage />} />
        <Route path="earnings" element={<CR.EarningsPage />} />
        <Route path="reviews" element={<CR.ReviewsPage />} />
        <Route path="messages" element={<CR.MessagesPage />} />
        <Route path="settings" element={<CR.CourierSettingsPage />} />
        <Route path="*" element={<Navigate to="/courier" replace />} />
      </Route>
      <Route path="/client" element={user?.role === "customer" ? <ManagerLayout customer /> : <Navigate to={user ? "/" : "/login"} replace />}>
        <Route index element={<CU.CustomerDashboard />} />
        <Route path="home" element={<CU.HomeInfoPage />} />
        <Route path="menu" element={<CU.MenuPage key="m" />} />
        <Route path="promos" element={<CU.PromosPage />} />
        <Route path="orders" element={<CU.OrdersPage />} />
        <Route path="favorites" element={<CU.MenuPage key="f" favOnly />} />
        <Route path="addresses" element={<CU.AddressesPage />} />
        <Route path="payments" element={<CU.PaymentsPage />} />
        <Route path="bonus" element={<CU.BonusPage />} />
        <Route path="feedback" element={<CU.FeedbackPage />} />
        <Route path="faq" element={<CU.FaqPage />} />
        <Route path="*" element={<Navigate to="/client" replace />} />
      </Route>
      <Route path="/" element={!user ? <Navigate to="/login" replace /> : user.role === "admin" ? <Navigate to="/admin" replace /> : user.role === "manager" ? <Navigate to="/manager" replace /> : user.role === "cashier" ? <Navigate to="/cashier" replace /> : user.role === "kitchen" ? <Navigate to="/kitchen" replace /> : user.role === "storekeeper" ? <Navigate to="/store" replace /> : user.role === "waiter" ? <Navigate to="/waiter" replace /> : user.role === "courier" ? <Navigate to="/courier" replace /> : user.role === "customer" ? <Navigate to="/client" replace /> : <HomePage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
