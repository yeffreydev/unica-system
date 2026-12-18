"use client";
import { ReactNode } from "react";
import { useTenant } from "@/context/TenantContext";
import { DesktopFailed, DesktopStarting } from "./desktop/DesktopScreens";
import { TenantNotFound, TenantUnreachable } from "./TenantNotFound";

/** Pantalla de carga mínima mientras se resuelve el dominio. */
function Resolving() {
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center gap-4 bg-background">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/aquinace.svg" alt="Aquí Nace" className="an-pop h-10 w-auto dark:hidden" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/aquinace-light.svg" alt="Aquí Nace" className="an-pop hidden h-10 w-auto dark:block" />
      <div className="h-1 w-24 overflow-hidden rounded-full bg-secondary">
        <div className="h-full w-1/2 rounded-full bg-primary an-load" />
      </div>
    </div>
  );
}

/**
 * Solo deja pasar a la app cuando el dominio tiene una asociación. Si no la
 * tiene, muestra el error bonito y nada más: ni login ni menús.
 */
export function TenantGate({ children }: { children: ReactNode }) {
  const { status, code, desktop, refresh } = useTenant();

  if (desktop && status === "loading") return <DesktopStarting />;
  if (desktop && status === "unreachable") return <DesktopFailed onRetry={refresh} />;

  if (status === "loading") return <Resolving />;
  if (status === "missing") return <TenantNotFound code={code} onRetry={refresh} />;
  if (status === "unreachable") return <TenantUnreachable code={code} onRetry={refresh} />;
  return <>{children}</>;
}
