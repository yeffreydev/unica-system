"use client";
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import apiClient, { getTenantCode } from "@/config/apiClient";
import appConfig from "@/config/config";
import { isDesktop, resolveApiHost } from "@/config/runtime";
import { AuthContext } from "@/context/auth/AuthContex";

/**
 * Avisos en tiempo real de la asociación.
 *
 * Se mantiene una conexión abierta con `/live/events`; cada vez que alguien
 * registra algo, el servidor avisa y las pantallas suscritas con
 * `useLiveUpdate` vuelven a pedir sus datos. Si la conexión se cae (o el
 * servidor no la ofrece) se consulta cada pocos segundos hasta recuperarla.
 */
export type LiveStatus = "connecting" | "live" | "polling";

interface LiveContextType {
  status: LiveStatus;
  subscribe: (listener: () => void) => () => void;
}

const LiveContext = createContext<LiveContextType>({ status: "connecting", subscribe: () => () => {} });

/** Agrupa ráfagas de avisos en una sola actualización. */
const COALESCE_MS = 250;
const POLL_MS = 15_000;
/** El servidor manda una señal cada 20 s; sin nada en este tiempo, se cayó. */
const SILENCE_MS = 45_000;
const MAX_BACKOFF_MS = 30_000;

export function LiveProvider({ children }: { children: ReactNode }) {
  const { auth } = useContext(AuthContext);
  const token = auth.token;
  const [status, setStatus] = useState<LiveStatus>("connecting");
  const listeners = useRef(new Set<() => void>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);

  const notify = useCallback(() => {
    // Con la pestaña oculta no se gasta red: se actualiza al volver.
    if (document.hidden) {
      dirty.current = true;
      return;
    }
    if (timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      listeners.current.forEach((listener) => listener());
    }, COALESCE_MS);
  }, []);

  const subscribe = useCallback((listener: () => void) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  // Conexión con el servidor.
  useEffect(() => {
    if (!token) return;
    let stopped = false;
    let attempts = 0;
    let lastSignal = Date.now();
    let controller: AbortController | null = null;
    let wake: (() => void) | null = null;

    const sleep = (ms: number) =>
      new Promise<void>((resolve) => {
        const id = setTimeout(resolve, ms);
        wake = () => {
          clearTimeout(id);
          resolve();
        };
      });

    const listen = async () => {
      controller = new AbortController();
      const headers: Record<string, string> = { Authorization: `Bearer ${token}`, Accept: "text/event-stream" };
      if (!isDesktop()) headers["X-Tenant-Code"] = getTenantCode();
      const response = await fetch(`${resolveApiHost(appConfig.apiHost)}/live/events`, {
        headers,
        signal: controller.signal,
        cache: "no-store",
      });
      if (!response.ok || !response.body) throw new Error(`live ${response.status}`);

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return;
        lastSignal = Date.now();
        buffer += decoder.decode(value, { stream: true });
        const messages = buffer.split("\n\n");
        buffer = messages.pop() ?? "";
        for (const message of messages) {
          const event = /^event: ?(.+)$/m.exec(message)?.[1];
          if (event === "ready") {
            attempts = 0;
            setStatus("live");
            // Recupera lo que haya pasado mientras no había conexión.
            notify();
          } else if (event === "change") {
            notify();
          }
        }
      }
    };

    const run = async () => {
      while (!stopped) {
        lastSignal = Date.now();
        try {
          await listen();
        } catch {
          /* se reintenta abajo */
        }
        if (stopped) return;
        setStatus("polling");
        attempts += 1;
        const backoff = Math.min(MAX_BACKOFF_MS, 1000 * 2 ** Math.min(attempts - 1, 5));
        await sleep(backoff * (0.5 + Math.random() * 0.5));
      }
    };
    void run();

    const watchdog = setInterval(() => {
      if (Date.now() - lastSignal > SILENCE_MS) controller?.abort();
    }, 10_000);

    const onReturn = () => {
      if (document.hidden) return;
      if (Date.now() - lastSignal > SILENCE_MS) controller?.abort();
      wake?.();
      if (dirty.current) {
        dirty.current = false;
        notify();
      }
    };
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("online", onReturn);

    return () => {
      stopped = true;
      controller?.abort();
      wake?.();
      clearInterval(watchdog);
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("online", onReturn);
    };
  }, [token, notify]);

  // Respaldo sin conexión en vivo.
  useEffect(() => {
    if (!token || status === "live") return;
    const id = setInterval(notify, POLL_MS);
    return () => clearInterval(id);
  }, [token, status, notify]);

  // Lo que registra esta misma pantalla se refleja aunque no haya conexión.
  useEffect(() => {
    const id = apiClient.interceptors.response.use((response) => {
      if ((response.config.method ?? "get").toLowerCase() !== "get") notify();
      return response;
    });
    return () => apiClient.interceptors.response.eject(id);
  }, [notify]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    },
    [],
  );

  const value = useMemo(() => ({ status, subscribe }), [status, subscribe]);
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

export const useLiveStatus = () => useContext(LiveContext).status;

/** Ejecuta `onChange` cada vez que cambia algo en la asociación. */
export function useLiveUpdate(onChange: () => void) {
  const { subscribe } = useContext(LiveContext);
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });
  useEffect(() => subscribe(() => latest.current()), [subscribe]);
}
