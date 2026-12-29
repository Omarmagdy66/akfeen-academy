import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import { queryClient } from "@/lib/queryClient";

export type Role = "admin" | "teacher" | "student" | "parent";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  role: Role;
  isActive?: boolean;
  createdAt: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
  resetPassword: (token: string, password: string) => Promise<void>;
  refreshUser: () => Promise<void>;
}

export interface RegisterData {
  name: string;
  email: string;
  phone?: string;
  password: string;
  role?: Role;
  level?: string;
  packageId?: number;
  teacherId?: number;
  notes?: string;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function apiFetch<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const base = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
  const { headers: customHeaders, ...rest } = options ?? {};
  const headers = new Headers(customHeaders);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(`${base}${path}`, {
    credentials: "include",
    ...rest,
    headers,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error ?? body.message ?? "حدث خطأ غير متوقع");
  }
  return body as T;
}

const AUTH_SYNC_CHANNEL = "akfeen-auth";

function broadcastLogout(): void {
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel(AUTH_SYNC_CHANNEL);
      ch.postMessage({ type: "logout" });
      ch.close();
    }
  } catch {
    // ignore
  }
  try {
    localStorage.setItem("akfeen-logout-event", String(Date.now()));
  } catch {
    // ignore
  }
}

function clearPrivateQueries(): void {
  queryClient.removeQueries({
    predicate: (q) => !String(q.queryKey?.[0] ?? "").startsWith("/api/public/"),
  });
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const hadAuthenticatedUserRef = useRef(false);

  const fetchMe = useCallback(async () => {
    try {
      const data = await apiFetch<{ user: AuthUser }>("/api/auth/me");
      hadAuthenticatedUserRef.current = true;
      setUser(data.user);
    } catch {
      if (hadAuthenticatedUserRef.current) {
        hadAuthenticatedUserRef.current = false;
        clearPrivateQueries();
      }
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  useEffect(() => {
    const clearLocalAuth = () => {
      hadAuthenticatedUserRef.current = false;
      clearPrivateQueries();
      setUser(null);
    };
    let ch: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        ch = new BroadcastChannel(AUTH_SYNC_CHANNEL);
        ch.onmessage = (ev) => {
          if (ev.data?.type === "logout") clearLocalAuth();
        };
      }
    } catch {
      // ignore
    }
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === "akfeen-logout-event") clearLocalAuth();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      ch?.close();
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const login = async (email: string, password: string) => {
    const data = await apiFetch<{ user: AuthUser }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    clearPrivateQueries();
    hadAuthenticatedUserRef.current = true;
    setUser(data.user);
  };

  const register = async (registerData: RegisterData) => {
    const data = await apiFetch<{ user: AuthUser }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(registerData),
    });
    clearPrivateQueries();
    hadAuthenticatedUserRef.current = true;
    setUser(data.user);
  };

  const logout = async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } finally {
      hadAuthenticatedUserRef.current = false;
      clearPrivateQueries();
      setUser(null);
      broadcastLogout();
    }
  };

  const forgotPassword = async (email: string) => {
    await apiFetch("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  };

  const resetPassword = async (token: string, password: string) => {
    await apiFetch("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, password }),
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        forgotPassword,
        resetPassword,
        refreshUser: fetchMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export function dashboardPathForRole(role: Role): string {
  switch (role) {
    case "admin":
      return "/dashboard/admin";
    case "teacher":
      return "/dashboard/teacher";
    case "parent":
      return "/dashboard/parent";
    case "student":
    default:
      return "/dashboard/student";
  }
}
