"use client";

import { useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import apiClient from "@/config/apiClient";
import type { SyncStatus } from "@/context/SyncContext";
import { cn } from "@/lib/utils";

/** Primera descarga de la asociación, con su avance real. */
export function LinkProgress() {
  const [progress, setProgress] = useState<SyncStatus["progress"]>(null);

  useEffect(() => {
    const id = setInterval(() => {
      apiClient
        .get<SyncStatus>("/sync/status")
        .then(({ data }) => setProgress((prev) => data.progress ?? prev))
        .catch(() => undefined);
    }, 250);
    return () => clearInterval(id);
  }, []);

  const step = !progress ? 0 : progress.phase === "finish" ? 2 : 1;
  const ratio = progress?.total ? Math.min(progress.done / progress.total, 1) : 0;
  const steps = ["Entrando a tu asociación", "Bajando socios, préstamos y asambleas", "Dejando todo listo sin internet"];

  return (
    <div className="flex w-full flex-col items-center text-center" role="status">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/mascota/explicando.webp" alt="" className="an-float h-40 w-40 object-contain" />
      <h2 className="mt-4 text-2xl font-semibold tracking-tight">Guardando todo en esta computadora</h2>
      <p className="mt-1.5 text-muted-foreground">Solo pasa la primera vez. No cierres la app.</p>

      <div className="mt-7 h-2.5 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className="h-full origin-left rounded-full bg-primary transition-transform duration-300 ease-out"
          style={{ transform: `scaleX(${step === 0 ? 0.04 : 0.08 + ratio * 0.92})` }}
        />
      </div>
      <p className="mt-2 h-5 text-sm tabular-nums text-muted-foreground">
        {step > 0 && progress ? `${progress.done.toLocaleString("es-PE")} de ${progress.total.toLocaleString("es-PE")} registros` : ""}
      </p>

      <ol className="mt-5 flex w-full flex-col gap-3 text-left">
        {steps.map((label, i) => (
          <li key={label} className={cn("flex items-center gap-3 transition-opacity", i > step && "opacity-45")}>
            <span
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
                i < step ? "bg-primary text-primary-foreground" : "bg-secondary text-primary",
              )}
            >
              {i < step ? <Check className="an-pop h-4 w-4" /> : i === step ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            </span>
            <span className={i === step ? "font-medium" : ""}>{label}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
