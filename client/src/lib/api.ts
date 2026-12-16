export type Role =
  | "admin" | "manager" | "cashier" | "waiter"
  | "kitchen" | "storekeeper" | "courier" | "customer";

export interface User {
  id: number;
  username: string;
  fullName: string;
  role: Role;
}

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? "UNKNOWN");
  return data as T;
}

/** "Meni eslab qolish" belgilansa token localStorage'da, aks holda sessionStorage'da saqlanadi. */
export function getToken() {
  return localStorage.getItem("token") ?? sessionStorage.getItem("token");
}
export function saveToken(token: string, remember: boolean) {
  clearToken();
  (remember ? localStorage : sessionStorage).setItem("token", token);
}
export function clearToken() {
  localStorage.removeItem("token");
  sessionStorage.removeItem("token");
}

export const api = {
  login: (login: string, password: string, remember: boolean) =>
    request<{ token: string; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ login, password, remember }),
    }),
  me: () => request<{ user: User }>("/auth/me"),
};
