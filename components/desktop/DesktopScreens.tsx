"use client";

import { ReactNode, useState } from "react";
import { RefreshCw } from "lucide-react";

function Stage({ mascot, title, children }: { mascot: string; title: string; children: ReactNode }) {
  return (
    <div data-tauri-drag-region className="brand-panel relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden px-6 text-center">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="an-aurora absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full bg-[#3fd8bf]/25 blur-[100px]" />
        <div className="absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-white/10 motion-safe:animate-[spin_60s_linear_infinite]" />
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/mascota/${mascot}.webp`} alt="" className="an-float relative h-52 w-52 object-contain drop-shadow-[0_28px_36px_rgba(0,0,0,0.35)]" />
      <h1 className="an-rise relative mt-6 text-3xl font-semibold tracking-tight">{title}</h1>
      {children}
    </div>
  );
}

/** Mientras despierta el servidor local (un par de segundos). */
export function DesktopStarting() {
  return (
    <Stage mascot="saludando" title="Aquí Nace">
      <p className="an-rise relative mt-2 text-white/80">Abriendo tu asociación</p>
      <div className="relative mt-6 h-1.5 w-40 overflow-hidden rounded-full bg-white/20">
        <div className="an-load h-full w-1/2 rounded-full bg-[#7ff0da]" />
      </div>
    </Stage>
  );
}

/** El servidor local no arrancó. Los datos siguen en el disco. */
export function DesktopFailed({ onRetry }: { onRetry: () => Promise<void> | void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Stage mascot="triste" title="No pudimos abrir tus datos">
      <p className="relative mt-3 max-w-md leading-relaxed text-white/80">
        Lo que registraste sigue guardado en esta computadora. Cierra la app, vuelve a abrirla y, si continúa igual, escribe a soporte.
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await onRetry();
          setBusy(false);
        }}
        className="relative mt-7 inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3 font-semibold text-[#06655a] transition-transform active:scale-[0.98] disabled:opacity-70"
      >
        <RefreshCw className={busy ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
        Volver a intentar
      </button>
    </Stage>
  );
}
