"use client";

import { RegisterForm } from "./RegisterForm";
import { AuthShell } from "@/components/auth/AuthShell";

export default function RegisterPage() {
  return (
    <AuthShell
      eyebrow="Empieza hoy"
      title="Haz crecer a tu comunidad"
      text="Registra a tus socios, define las acciones, presta y reparte utilidades con las cuentas siempre cuadradas."
      mascot="feliz"
    >
      <RegisterForm />
    </AuthShell>
  );
}
