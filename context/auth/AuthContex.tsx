"use client";
import { createContext, useState, useEffect, ReactNode } from "react";
import apiClient from "@/config/apiClient";
import { useRouter, usePathname } from "next/navigation";

interface AuthState {
  token: string | null;
  authenticated: boolean;
}

interface AuthContextType {
  loginUser: (token: string) => void;
  logout: () => void;
  auth: AuthState;
  loading: boolean;
}

/** Rutas accesibles sin sesión iniciada. */
const PUBLIC_ROUTES = ['/login', '/register'];

/**
 * Sesión entregada por el panel de asociaciones: al crear una asociación, el
 * panel abre `<host>/start#token=...` para que el creador entre directo al
 * onboarding sin escribir las credenciales sembradas.
 *
 * El token viaja en el hash (el navegador nunca lo manda al servidor) y se
 * borra de la URL apenas se lee.
 */
function consumeHandoffToken(): string | null {
  if (typeof window === "undefined") return null;
  const hash = window.location.hash;
  if (!hash.includes("token=")) return null;

  const token = new URLSearchParams(hash.slice(1)).get("token");
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
  if (!token) return null;

  localStorage.setItem("auth", JSON.stringify({ token }));
  return token;
}

const initialState: AuthContextType = {
  loginUser: () => {},
  logout: () => {},
  auth: {
    token: null,
    authenticated: false,
  },
  loading: true,
};

export const AuthContext = createContext<AuthContextType>(initialState);

interface AuthProviderProps {
  children: ReactNode;
}

/** true si el JWT ya venció (sin `exp` se considera vigente). */
function isExpired(token: string): boolean {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return typeof payload.exp === "number" && payload.exp * 1000 <= Date.now();
  } catch {
    return false;
  }
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [auth, setAuth] = useState<AuthState>(initialState.auth);
  const router = useRouter();
  const pathname = usePathname();

  const logout = () => {
    localStorage.removeItem("auth");
    localStorage.removeItem("bank");
    apiClient.defaults.headers.common["Authorization"] = "";

    setAuth({
      token: null,
      authenticated: false,
    });
    router.push("/login");
  };

  const loginUser = (token: string) => {
    localStorage.setItem("auth", JSON.stringify({ token }));
    apiClient.defaults.headers.common["Authorization"] = `Bearer ${token}`;

    setAuth({
      token,
      authenticated: true,
    });
  };

  const loadToken = () => {
    // Un token entregado por el panel gana sobre la sesión guardada.
    const handoffToken = consumeHandoffToken();
    const authData = localStorage.getItem("auth") as string;
    let token = handoffToken ?? (authData ? JSON.parse(authData).token : null);
    // Sesión vencida: directo al login, sin mostrar el panel un instante.
    if (token && isExpired(token)) {
      localStorage.removeItem("auth");
      token = null;
    }

    if (token) {
      apiClient.defaults.headers.common["Authorization"] = `Bearer ${token}`;

      // Simple 401/403 interceptor - just logout on auth errors
      apiClient.interceptors.response.use(
        (response) => response,
        async (error) => {
          if (error.response?.status === 401 || error.response?.status === 403) {
            console.error("Token inválido o expirado, cerrando sesión...");
            logout();
          }
          return Promise.reject(error);
        }
      );

      setAuth({
        token,
        authenticated: true,
      });
    }
    setLoading(false);
  };

  useEffect(() => {
    loadToken();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const isPublicRoute = PUBLIC_ROUTES.some((route) => pathname.startsWith(route));
    if (!loading && !auth.authenticated && !isPublicRoute) {
      router.push('/login');
    }
    if (!loading && auth.authenticated && isPublicRoute) {
      router.push('/');
    }
  }, [loading, auth.authenticated, pathname, router]);

  // Solo se muestra lo que corresponde: el panel con sesión, las rutas
  // públicas sin ella. Mientras redirige, una pantalla de carga.
  const isPublicRoute = PUBLIC_ROUTES.some((route) => pathname.startsWith(route));
  const ready = !loading && (auth.authenticated ? !isPublicRoute : isPublicRoute);

  return (
    <AuthContext.Provider
      value={{
        loginUser,
        logout,
        auth,
        loading,
      }}
    >
      {ready ? (
        children
      ) : (
        <div className="flex h-screen w-screen items-center justify-center bg-background">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      )}
    </AuthContext.Provider>
  );
};
