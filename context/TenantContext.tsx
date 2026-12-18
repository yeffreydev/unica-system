"use client";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import axios from "axios";
import apiClient, { getTenantCode } from "@/config/apiClient";
import { isDesktop } from "@/config/runtime";
import { CurrencyInfo, getCurrency, setCurrentCurrency } from "@/lib/currency";

/** Lo que se espera a que arranque el servidor local del escritorio. */
const LOCAL_BOOT_MS = 60_000;

/** Lo que el servidor sabe de la asociación del dominio actual. */
export interface TenantInfo {
  code: string;
  name: string | null;
  onboardingCompleted: boolean;
  /** Moneda de la asociación (ISO 4217). Servidores viejos no la mandan. */
  currency?: string;
}

export type TenantStatus =
  /** Consultando al servidor. */
  | "loading"
  /** El dominio tiene una asociación activa. */
  | "ready"
  /** El servidor respondió 404: nadie registró una asociación en este dominio. */
  | "missing"
  /** No se pudo hablar con el servidor (sin red, servidor caído). */
  | "unreachable";

interface TenantContextType {
  status: TenantStatus;
  tenant: TenantInfo | null;
  /** Dominio que se intentó resolver (para mostrarlo en el error). */
  code: string;
  /** Corre dentro de la app de escritorio. Se sabe recién en el cliente. */
  desktop: boolean;
  /** Vuelve a consultar al servidor. */
  refresh: () => Promise<void>;
  /** Marca localmente el onboarding como terminado (después del POST). */
  markOnboarded: () => void;
  /** Moneda en la que la asociación lleva sus montos. */
  currency: CurrencyInfo;
  /** Guarda la moneda en el servidor y la aplica a toda la web. */
  updateCurrency: (code: string) => Promise<void>;
}

export const TenantContext = createContext<TenantContextType>({
  status: "loading",
  tenant: null,
  code: "",
  desktop: false,
  refresh: async () => {},
  markOnboarded: () => {},
  currency: getCurrency(),
  updateCurrency: async () => {},
});

export const useTenant = () => useContext(TenantContext);

/**
 * Moneda de la asociación. Úsalo en componentes que deben volver a pintarse
 * cuando el administrador la cambia; el resto puede llamar a `money()` de
 * `@/lib/currency` directamente.
 */
export const useCurrency = () => useContext(TenantContext).currency;

/**
 * Resuelve la asociación del dominio ANTES de pintar cualquier pantalla.
 *
 * En el navegador cada asociación vive en su propio subdominio
 * (`miunica.aquinace.com`); si ese dominio no tiene asociación, ninguna
 * pantalla tiene sentido y se muestra un error claro en vez de un login que
 * siempre falla. En el escritorio se espera a que despierte el servidor local,
 * que tiene una sola asociación (o ninguna, si la app es recién instalada).
 */
export function TenantProvider({ children }: { children: ReactNode }) {
  const [desktop, setDesktop] = useState(false);
  const [status, setStatus] = useState<TenantStatus>("loading");
  const [tenant, setTenant] = useState<TenantInfo | null>(null);
  const [code, setCode] = useState("");
  const [currency, setCurrency] = useState<CurrencyInfo>(getCurrency);

  const refresh = useCallback(async () => {
    if (isDesktop()) {
      setDesktop(true);
      const deadline = Date.now() + LOCAL_BOOT_MS;
      for (;;) {
        try {
          const { data } = await apiClient.get<TenantInfo>("/tenants/current", { timeout: 3000 });
          setCurrency(setCurrentCurrency(data.currency));
          setTenant(data);
          setCode(data.code);
          break;
        } catch (e) {
          // 404: la app está lista pero todavía no se enlazó a una asociación.
          if (axios.isAxiosError(e) && e.response) {
            setTenant(null);
            break;
          }
          if (Date.now() > deadline) {
            setStatus("unreachable");
            return;
          }
          await new Promise((resolve) => setTimeout(resolve, 200));
        }
      }
      setStatus("ready");
      return;
    }
    const current = getTenantCode();
    setCode(current);
    setStatus("loading");
    try {
      const { data } = await apiClient.get<TenantInfo>("/tenants/current");
      // Antes de marcar "ready": las pantallas formatean montos al pintarse.
      setCurrency(setCurrentCurrency(data.currency));
      setTenant(data);
      setStatus("ready");
    } catch (e) {
      if (!axios.isAxiosError(e) || !e.response) {
        setStatus("unreachable");
        return;
      }
      const body = e.response.data as { error?: string } | undefined;
      if (e.response.status === 404 && body?.error === "TENANT_NOT_FOUND") {
        setTenant(null);
        setStatus("missing");
        return;
      }
      // Cualquier otra respuesta (servidor viejo sin el endpoint, 500, etc.):
      // se deja pasar para no bloquear la app por un problema ajeno al dominio.
      setTenant(null);
      setStatus("ready");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const markOnboarded = useCallback(() => {
    setTenant((t) => (t ? { ...t, onboardingCompleted: true } : t));
  }, []);

  const updateCurrency = useCallback(async (next: string) => {
    const { data } = await apiClient.put<{ currency: string }>(
      "/tenants/current/currency",
      { currency: next },
    );
    setCurrency(setCurrentCurrency(data.currency));
    setTenant((t) => (t ? { ...t, currency: data.currency } : t));
  }, []);

  return (
    <TenantContext.Provider
      value={{ status, tenant, code, desktop, refresh, markOnboarded, currency, updateCurrency }}
    >
      {children}
    </TenantContext.Provider>
  );
}
