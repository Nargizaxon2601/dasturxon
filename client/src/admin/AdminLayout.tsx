import { Outlet } from "react-router-dom";
import { AdminProvider, useAdmin } from "./AdminContext";
import { Sidebar } from "./components/Sidebar";

function Toast() {
  const { toast } = useAdmin();
  if (!toast) return null;
  return (
    <div role="status" className="fixed right-6 bottom-6 z-[100] rounded-xl bg-slate-900 px-5 py-3 text-white shadow-xl">
      {toast}
    </div>
  );
}

export default function AdminLayout() {
  return (
    <AdminProvider>
      <div className="flex min-h-[var(--vh)] bg-[#f3f6f4]">
        <Sidebar />
        <main className="min-w-0 flex-1 px-6 pt-4 pb-6">
          <Outlet />
        </main>
      </div>
      <Toast />
    </AdminProvider>
  );
}
