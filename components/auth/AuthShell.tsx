"use client";
import { CSSProperties, ReactNode } from "react";
import { Check, FileSignature, Users } from "lucide-react";
import { ThemeToggle } from "@/components/ui/theme-toggle";

const vars = (v: Record<string, string | number>) => v as CSSProperties;

/** Alturas de las barras decorativas (no representan montos de nadie). */
const BARS = [38, 52, 46, 66, 60, 82, 100];

/** Escena del panel de marca: Run Run con tarjetas que flotan a su alrededor. */
function Scene({ mascot }: { mascot: string }) {
  return (
    <div className="relative mx-auto h-[360px] w-full max-w-[460px] select-none" aria-hidden>
      <div className="absolute left-1/2 top-1/2 h-[300px] w-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/15" />
      <div className="absolute left-1/2 top-1/2 h-[400px] w-[400px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-white/10 motion-safe:animate-[spin_60s_linear_infinite]" />

      <div className="an-pop absolute inset-x-0 top-6 flex justify-center" style={vars({ "--i": 3 })}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/mascota/${mascot}.webp`}
          alt=""
          className="an-float h-[300px] w-[300px] object-contain drop-shadow-[0_28px_36px_rgba(0,0,0,0.35)]"
        />
      </div>

      <div className="an-pop absolute left-0 top-2" style={vars({ "--i": 8 })}>
        <div className="glass an-float w-[150px] rounded-2xl p-3.5" style={vars({ "--delay": "-2s", "--tilt": "-3deg" })}>
          <p className="text-[11px] font-medium text-white/75">Ahorro del grupo</p>
          <div className="mt-2.5 flex h-14 items-end gap-1.5">
            {BARS.map((h, i) => (
              <span
                key={i}
                className="an-grow-y flex-1 rounded-t-[4px] bg-gradient-to-t from-white/35 to-[#7ff0da]"
                style={vars({ height: `${h}%`, "--i": i + 6 })}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="an-pop absolute right-0 top-[92px]" style={vars({ "--i": 11 })}>
        <div className="glass an-float flex items-center gap-2.5 rounded-2xl py-2.5 pl-2.5 pr-4" style={vars({ "--delay": "-4s", "--tilt": "3deg" })}>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#7ff0da] text-[#04302b]">
            <Check className="h-4 w-4" strokeWidth={3} />
          </span>
          <span className="text-[13px] font-semibold leading-tight">Aporte registrado</span>
        </div>
      </div>

      <div className="an-pop absolute bottom-2 left-2" style={vars({ "--i": 14 })}>
        <div className="glass an-float flex items-center gap-2.5 rounded-2xl py-2.5 pl-2.5 pr-4" style={vars({ "--delay": "-1s", "--tilt": "2deg" })}>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
            <FileSignature className="h-4 w-4" />
          </span>
          <span className="text-[13px] font-semibold leading-tight">Acta firmada</span>
        </div>
      </div>

      <div className="an-pop absolute bottom-8 right-1" style={vars({ "--i": 17 })}>
        <div className="glass an-float flex items-center gap-2.5 rounded-2xl py-2.5 pl-2.5 pr-4" style={vars({ "--delay": "-3s", "--tilt": "-2deg" })}>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
            <Users className="h-4 w-4" />
          </span>
          <span className="text-[13px] font-semibold leading-tight">Todos presentes</span>
        </div>
      </div>
    </div>
  );
}

interface AuthShellProps {
  eyebrow: string;
  title: ReactNode;
  text: string;
  /** Archivo en /public/mascota sin extensión. */
  mascot?: string;
  /** Etiqueta de la esquina del panel (p. ej. el dominio). */
  badge?: string;
  children: ReactNode;
}

/**
 * Marco de las pantallas sin sesión: panel de marca animado a la izquierda y
 * formulario a la derecha. En celular el panel se reduce a una cabecera con la
 * mascota asomada y el formulario sube como una hoja.
 */
export function AuthShell({ eyebrow, title, text, mascot = "saludando", badge, children }: AuthShellProps) {
  return (
    <div className="flex min-h-[100dvh] w-full flex-col bg-background lg:flex-row lg:p-4">
      <aside data-window-inset data-tauri-drag-region className="brand-panel relative flex flex-col overflow-hidden px-6 pb-16 pt-6 sm:px-10 lg:w-[52%] lg:rounded-[32px] lg:px-12 lg:py-10">
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          <div className="an-aurora absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full bg-[#3fd8bf]/25 blur-[100px]" />
          <div className="an-aurora absolute -bottom-32 right-[-10%] h-[460px] w-[460px] rounded-full bg-[#021a17]/60 blur-[110px]" style={vars({ "--delay": "-7s" })} />
          <div
            className="absolute inset-0 opacity-[0.14]"
            style={{
              backgroundImage: "radial-gradient(rgba(255,255,255,0.9) 1px, transparent 1px)",
              backgroundSize: "24px 24px",
              maskImage: "radial-gradient(ellipse at 60% 40%, black 10%, transparent 70%)",
              WebkitMaskImage: "radial-gradient(ellipse at 60% 40%, black 10%, transparent 70%)",
            }}
          />
        </div>

        <div className="an-rise relative z-10 flex items-center justify-between gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/aquinace.svg" alt="Aquí Nace" className="h-8 w-auto brightness-0 invert lg:h-9" />
          {badge && (
            <span className="glass hidden min-w-0 items-center gap-2 rounded-full px-3 py-1 text-xs font-medium sm:inline-flex">
              <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-[#7ff0da]" />
              <span className="truncate">{badge}</span>
            </span>
          )}
        </div>

        <div className="relative z-10 hidden flex-1 items-center py-6 lg:flex">
          <Scene mascot={mascot} />
        </div>

        <div className="relative z-10 mt-7 max-w-[62%] sm:max-w-md lg:mt-0 lg:max-w-lg">
          <p className="an-rise text-xs font-medium text-[#9ff3e2] lg:text-sm" style={vars({ "--i": 1 })}>{eyebrow}</p>
          <h1
            className="an-rise mt-1.5 text-balance break-words text-[28px] font-semibold leading-[1.08] tracking-tight sm:text-4xl xl:text-5xl"
            style={vars({ "--i": 2 })}
          >
            {title}
          </h1>
          <p className="an-rise mt-4 hidden text-base leading-relaxed text-white/80 sm:block" style={vars({ "--i": 3 })}>{text}</p>
        </div>

        {/* Celular y tablet: la mascota asoma por detrás de la hoja. */}
        <div className="an-pop absolute -bottom-3 right-2 sm:right-10 lg:hidden" style={vars({ "--i": 4 })} aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/mascota/${mascot}.webp`} alt="" className="an-float h-36 w-36 object-contain sm:h-48 sm:w-48" />
        </div>
      </aside>

      <section className="relative z-10 -mt-8 flex flex-1 flex-col rounded-t-[32px] bg-background lg:mt-0 lg:rounded-none">
        <div className="flex justify-end px-5 pt-4 sm:px-8">
          <ThemeToggle />
        </div>
        <div className="flex flex-1 items-start justify-center px-6 pb-10 pt-1 sm:px-10 lg:items-center lg:pb-14">
          <div className="w-full max-w-[400px]">{children}</div>
        </div>
      </section>
    </div>
  );
}

/** Campo de texto grande de las pantallas de acceso. */
export const authInput =
  "peer h-[54px] w-full rounded-2xl border border-input bg-card pl-12 pr-4 text-base text-foreground shadow-sm outline-none transition-all duration-200 placeholder:text-muted-foreground/60 hover:border-primary/40 focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-60";

export const authIcon =
  "pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground transition-all duration-200 peer-focus:scale-110 peer-focus:text-primary";

export const authButton =
  "group relative flex h-[54px] w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-primary font-semibold text-primary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_16px_30px_-14px_hsl(var(--primary)/0.8)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-primary/90 active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60";

/** Brillo que cruza el botón principal al pasar el cursor. */
export function ButtonSheen() {
  return (
    <span
      aria-hidden
      className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 group-hover:translate-x-full"
    />
  );
}
