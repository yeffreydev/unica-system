"use client";

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import apiClient from "@/config/apiClient";
import { isDesktop } from "@/config/runtime";
import { useLiveUpdate } from "@/context/LiveContext";

export interface SyncStatus {
  /** Registros de esta computadora que la nube todavía no tiene. */
  pending: number;
  /** De esos, los que la nube rechazó. */
  failed: number;
  failedMessage: string | null;
  lastRunAt: string | null;
  lastPulledAt: string | null;
  lastPushedAt: string | null;
  lastError: string | null;
  running: boolean;
  progress: { phase: "upload" | "download" | "finish"; done: number; total: number } | null;
  online: boolean;
  /** La sesión en la nube venció: hace falta la contraseña para seguir. */
  needsLogin: boolean;
  tenantCode: string | null;
  /** Ya tiene la asociación completa y trabaja sin internet. */
  ready: boolean;
}

export interface SyncRunResult {
  ok: boolean;
  pushed: number;
  pulled: number;
  conflicts: number;
  errors: number;
  message: string | null;
}

/** Lo que le falta subir a una asamblea. */
export interface AssemblySync {
  id: string;
  pending: number;
  error: string | null;
}

interface SyncContextType {
  desktop: boolean;
  /** null hasta la primera respuesta del servidor local. */
  status: SyncStatus | null;
  /** Solo las asambleas con algo pendiente; null mientras no se sabe. */
  assemblies: Map<string, AssemblySync> | null;
  syncing: boolean;
  sync: (options?: { full?: boolean }) => Promise<SyncRunResult | null>;
  /** Renueva la sesión en la nube. Lanza si la contraseña no es correcta. */
  signIn: (username: string, password: string) => Promise<void>;
}

const SyncContext = createContext<SyncContextType>({
  desktop: false,
  status: null,
  assemblies: null,
  syncing: false,
  sync: async () => null,
  signIn: async () => {},
});

const POLL_MS = 10_000;
const POLL_BUSY_MS = 700;

/**
 * Estado de la sincronización de la instalación de escritorio.
 *
 * El trabajo lo hace el servidor local; acá se consulta cómo va (es una
 * llamada dentro de la misma máquina) y se lo despierta cuando el sistema avisa
 * que volvió el internet. En el navegador no hace nada.
 */
export function SyncProvider({ children }: { children: ReactNode }) {
  const desktop = isDesktop();
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [assemblies, setAssemblies] = useState<Map<string, AssemblySync> | null>(null);
  const [requested, setRequested] = useState(false);

  const refresh = useCallback(async () => {
    if (!desktop) return;
    try {
      const [s, a] = await Promise.all([
        apiClient.get<SyncStatus>("/sync/status"),
        apiClient.get<AssemblySync[]>("/sync/assemblies"),
      ]);
      setStatus(s.data);
      setAssemblies(new Map(a.data.map((row) => [row.id, row])));
    } catch {
      /* se vuelve a consultar en el próximo ciclo */
    }
  }, [desktop]);

  const inFlight = useRef(false);
  const sync = useCallback(
    async (options: { full?: boolean } = {}) => {
      if (!desktop || inFlight.current) return null;
      inFlight.current = true;
      setRequested(true);
      try {
        const { data } = await apiClient.post<SyncRunResult>(`/sync/run${options.full ? "?full=true" : ""}`);
        return data;
      } catch {
        return null;
      } finally {
        inFlight.current = false;
        setRequested(false);
        await refresh();
      }
    },
    [desktop, refresh],
  );

  const signIn = useCallback(
    async (username: string, password: string) => {
      await apiClient.post("/sync/session", { username, password });
      await refresh();
    },
    [refresh],
  );

  const syncing = requested || Boolean(status?.running);

  useEffect(() => {
    if (!desktop) return;
    void refresh();
    const id = setInterval(() => void refresh(), syncing ? POLL_BUSY_MS : POLL_MS);
    return () => clearInterval(id);
  }, [desktop, refresh, syncing]);

  // Apenas se guarda algo, el indicador pasa a rojo sin esperar al ciclo.
  useLiveUpdate(() => void refresh());

  useEffect(() => {
    if (!desktop) return;
    const onOnline = () => void sync();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [desktop, sync]);

  const value = useMemo(
    () => ({ desktop, status, assemblies, syncing, sync, signIn }),
    [desktop, status, assemblies, syncing, sync, signIn],
  );
  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export const useSync = () => useContext(SyncContext);
