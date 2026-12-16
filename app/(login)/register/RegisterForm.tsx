"use client";

import Link from "next/link";
import { ChangeEvent, FormEvent, useState } from "react";
import { ArrowRight, Check, ChevronLeft, Eye, EyeOff, Lock, Mail, Phone, UserRound } from "lucide-react";
import { authButton, authIcon, authInput, ButtonSheen } from "@/components/auth/AuthShell";
import { cn } from "@/lib/utils";

/**
 * Registro de una nueva cuenta, en pasos.
 *
 * Por ahora es solo interfaz: la navegación entre pasos funciona, pero el
 * envío está deshabilitado hasta que exista el endpoint de registro.
 */

const STEPS = [
  { title: "Tus datos", subtitle: "Cuéntanos quién eres." },
  { title: "Contacto", subtitle: "Para avisarte de tus asambleas." },
  { title: "Tu contraseña", subtitle: "Con esto entrarás al sistema." },
];

const emptyForm = {
  name: "",
  lastname: "",
  email: "",
  phone: "",
  password: "",
  passwordConfirm: "",
};

export const RegisterForm = () => {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(emptyForm);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // Hacia dónde se desliza el paso: adelante entra por la derecha.
  const [dir, setDir] = useState(1);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const isLast = step === STEPS.length - 1;
  const goNext = () => {
    setDir(1);
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };
  const goPrev = () => {
    setDir(-1);
    setStep((s) => Math.max(s - 1, 0));
  };

  // El registro aún no está conectado: no se envía nada.
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isLast) goNext();
  };

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-6">
      <div className="an-rise flex flex-col gap-1.5">
        <h2 className="text-3xl font-semibold tracking-tight text-foreground">Crear mi cuenta</h2>
        <p key={step} className="an-rise text-muted-foreground">{STEPS[step].subtitle}</p>
      </div>

      {/* Indicador de pasos */}
      <ol className="an-rise flex items-start" style={{ ["--i" as string]: 1 }}>
        {STEPS.map((s, i) => (
          <li key={s.title} aria-current={i === step ? "step" : undefined} className={cn("flex flex-col", i < STEPS.length - 1 && "flex-1")}>
            <div className="flex items-center">
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-all duration-300",
                  i < step && "border-primary bg-primary text-primary-foreground",
                  i === step && "scale-110 border-primary bg-card text-primary ring-4 ring-primary/15",
                  i > step && "border-border bg-card text-muted-foreground",
                )}
              >
                {i < step ? <Check className="an-pop h-4 w-4" strokeWidth={3} /> : i + 1}
              </span>
              {i < STEPS.length - 1 && (
                <span className="mx-2 h-[3px] flex-1 overflow-hidden rounded-full bg-border">
                  <span
                    className="block h-full origin-left rounded-full bg-primary transition-transform duration-500 ease-out"
                    style={{ transform: `scaleX(${i < step ? 1 : 0})` }}
                  />
                </span>
              )}
            </div>
            <span className={cn("mt-2 text-xs", i === step ? "font-medium text-foreground" : "text-muted-foreground")}>{s.title}</span>
          </li>
        ))}
      </ol>

      <div key={step} className="an-step flex min-h-[172px] flex-col gap-4" style={{ ["--from" as string]: `${dir * 28}px` }}>
        {step === 0 && (
          <>
            <Field label="Nombres">
              <span className="relative block">
                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="Rosa María"
                  className={authInput}
                  type="text"
                  autoComplete="given-name"
                  autoFocus
                />
                <UserRound className={authIcon} />
              </span>
            </Field>
            <Field label="Apellidos">
              <span className="relative block">
                <input
                  name="lastname"
                  value={form.lastname}
                  onChange={handleChange}
                  placeholder="Quispe Mamani"
                  className={authInput}
                  type="text"
                  autoComplete="family-name"
                />
                <UserRound className={authIcon} />
              </span>
            </Field>
          </>
        )}

        {step === 1 && (
          <>
            <Field label="Correo electrónico">
              <span className="relative block">
                <input
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="tucorreo@ejemplo.com"
                  className={authInput}
                  type="email"
                  autoComplete="email"
                  autoFocus
                />
                <Mail className={authIcon} />
              </span>
            </Field>
            <Field label="Teléfono">
              <span className="relative block">
                <input
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  placeholder="999 999 999"
                  className={authInput}
                  type="tel"
                  autoComplete="tel"
                />
                <Phone className={authIcon} />
              </span>
            </Field>
          </>
        )}

        {step === 2 && (
          <>
            <Field label="Contraseña">
              <span className="relative block">
                <input
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Tu contraseña"
                  className={authInput}
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  autoFocus
                />
                <Lock className={authIcon} />
              </span>
            </Field>
            <Field label="Repetir contraseña">
              <span className="relative block">
                <input
                  name="passwordConfirm"
                  value={form.passwordConfirm}
                  onChange={handleChange}
                  placeholder="Escríbela otra vez"
                  className={authInput}
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                />
                <Lock className={authIcon} />
              </span>
            </Field>

            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="ml-1 inline-flex items-center gap-2 self-start text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              {showPassword ? "Ocultar contraseñas" : "Mostrar contraseñas"}
            </button>

            <label className="ml-1 flex cursor-pointer items-start gap-2.5 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-border accent-[hsl(var(--primary))]"
              />
              <span>Acepto los términos del servicio y el tratamiento de mis datos.</span>
            </label>
          </>
        )}
      </div>

      <div className="an-rise flex flex-col gap-4" style={{ ["--i" as string]: 4 }}>
        <div className="flex items-center gap-3">
          {step > 0 && (
            <button
              type="button"
              onClick={goPrev}
              className="an-pop inline-flex h-[54px] items-center justify-center gap-1 rounded-2xl border border-border bg-card px-5 font-semibold text-muted-foreground transition-all hover:bg-secondary hover:text-foreground active:scale-[0.97]"
            >
              <ChevronLeft className="h-4 w-4" />
              Atrás
            </button>
          )}

          {isLast ? (
            <button
              type="submit"
              disabled
              className="flex h-[54px] flex-1 cursor-not-allowed select-none items-center justify-center gap-2.5 rounded-2xl border border-border bg-muted/60 px-4 font-semibold text-muted-foreground"
            >
              Crear cuenta
              <span className="rounded-full border border-border bg-background/60 px-2 py-0.5 text-[11px] font-medium">Próximamente</span>
            </button>
          ) : (
            <button type="button" onClick={goNext} className={cn(authButton, "flex-1")}>
              Continuar
              <ArrowRight className="h-[18px] w-[18px] transition-transform duration-200 group-hover:translate-x-1" />
              <ButtonSheen />
            </button>
          )}
        </div>

        {isLast && (
          <p className="text-center text-xs text-muted-foreground">
            El registro en línea todavía no está habilitado. Escríbenos a{" "}
            <a href="mailto:soporteqipi@aquinace.com" className="underline hover:text-foreground">
              soporteqipi@aquinace.com
            </a>{" "}
            para crear tu comunidad.
          </p>
        )}

        {step === 0 && (
          /* Crear una asociación (con correo o Google) se hace en el panel. */
          <a
            href="https://app.aquinace.com/register"
            target="_blank"
            rel="noreferrer"
            className="flex h-[54px] w-full items-center justify-center rounded-2xl border border-border bg-card px-4 font-semibold text-foreground transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-soft"
          >
            Crear mi asociación en el panel
          </a>
        )}

        <p className="mt-2 text-center text-sm text-muted-foreground">
          ¿Ya tienes cuenta?{" "}
          <Link href="/login" className="font-semibold text-primary underline-offset-4 hover:underline">
            Inicia sesión
          </Link>
        </p>
      </div>
    </form>
  );
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="ml-1 text-sm font-medium text-foreground/80">{label}</span>
      {children}
    </label>
  );
}
