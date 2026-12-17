import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, clearToken, getToken, saveToken, type User } from "./api";

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (login: string, password: string, remember: boolean) => Promise<void>;
  logout: () => void;
  guest: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(!!getToken());

  useEffect(() => {
    if (!getToken()) return;
    api.me()
      .then((r) => setUser(r.user))
      .catch(() => clearToken())
      .finally(() => setLoading(false));
  }, []);

  const value: AuthState = {
    user,
    loading,
    async login(login, password, remember) {
      const r = await api.login(login, password, remember);
      saveToken(r.token, remember);
      setUser(r.user);
    },
    async guest() {
      const r = await api.guest();
      saveToken(r.token, true);
      setUser(r.user);
    },
    logout() {
      api.logout().catch(() => undefined).finally(() => clearToken());
      setUser(null);
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
