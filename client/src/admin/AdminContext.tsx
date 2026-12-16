import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { adminApi, type Dashboard } from "../lib/api";

export interface AdminState {
  branch: string; // "all" yoki filial id
  setBranch: (b: string) => void;
  data: Dashboard | null;
  reload: () => Promise<void>;
  toast: string | null;
  showToast: (msg: string) => void;
  /** Menejer: filial tanlab bo'lmaydi (faqat o'z filiali) */
  locked?: boolean;
}

export const Ctx = createContext<AdminState | null>(null);

/** Admin bo'limlari uchun umumiy holat: tanlangan filial, dashboard ma'lumoti, qisqa xabarlar. */
export function AdminProvider({ children }: { children: ReactNode }) {
  const [branch, setBranchState] = useState(() => localStorage.getItem("admin.branch") ?? "all");
  const [data, setData] = useState<Dashboard | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setData(await adminApi.dashboard(branch));
  }, [branch]);

  useEffect(() => {
    reload().catch(() => setData(null));
  }, [reload]);

  const setBranch = (b: string) => {
    localStorage.setItem("admin.branch", b);
    setBranchState(b);
  };

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 3000);
  };

  return <Ctx.Provider value={{ branch, setBranch, data, reload, toast, showToast }}>{children}</Ctx.Provider>;
}

export function useAdmin() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAdmin must be used inside AdminProvider");
  return c;
}
