"use client";
import Link from "next/link";
import { LoginForm } from "./LoginForm";
import { AuthShell } from "@/components/auth/AuthShell";
import { useTenant } from "@/context/TenantContext";

export default function LoginPage() {
  const { tenant, code, desktop } = useTenant();
  const fresh = desktop && !tenant;
  // Algunas asociaciones tienen el dominio como nombre: en ese caso se muestra
  // solo el subdominio, capitalizado, en vez de "xxx.aquinace.com".
  const rawName = tenant?.name?.trim() ?? "";
  const label = (rawName && !rawName.includes(".") ? rawName : code.split(".")[0]) || "tu comunidad";
  const displayName = label.charAt(0).toUpperCase() + label.slice(1);

  return (
    <AuthShell
      eyebrow={fresh ? "Aquí Nace para computadora" : "Te damos la bienvenida a"}
      title={fresh ? "Tu asamblea no depende del internet" : displayName}
      text={
        desktop
          ? "Todo queda guardado en esta computadora y se sube a la nube cuando hay conexión."
          : "Asambleas, ahorros, préstamos y utilidades de tu comunidad, claros para todos los socios."
      }
      mascot="saludando"
      badge={desktop ? "Funciona sin internet" : code || "aquinace.com"}
    >
      <LoginForm />

      <p className="an-rise mt-8 text-center text-sm text-muted-foreground" style={{ ["--i" as string]: 8 }}>
        ¿Quieres crear tu propia asociación?{" "}
        <a
          href="https://app.aquinace.com"
          className="font-semibold text-primary underline-offset-4 hover:underline"
          target="_blank"
          rel="noreferrer"
        >
          Entra al panel
        </a>
      </p>
      <Link href="/register" className="sr-only">Registro</Link>
    </AuthShell>
  );
}
