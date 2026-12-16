"use client";

import { Skeleton } from "@/components/ui/skeleton";

/** Filas de carga para las tablas de reportes (en vez de "Sin registros"). */
export function ReportLoadingRows({ cols, rows = 8 }: { cols: number; rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <tr key={i} className="border-b">
          <td colSpan={Math.max(cols, 1)} className="px-3 py-2.5">
            <div className="flex items-center gap-3">
              <Skeleton className="h-4 w-36 shrink-0" />
              <Skeleton className="h-4 w-24 shrink-0 hidden sm:block" />
              <div className="flex flex-1 gap-2 justify-end">
                {Array.from({ length: 6 }).map((__, j) => (
                  <Skeleton key={j} className="h-4 flex-1 max-w-[90px]" style={{ opacity: 1 - j * 0.1 }} />
                ))}
              </div>
            </div>
          </td>
        </tr>
      ))}
    </>
  );
}

/** Estado vacío o de error, solo cuando la carga ya terminó. */
export function ReportEmptyRow({ cols, error, onRetry }: { cols: number; error?: boolean; onRetry?: () => void }) {
  return (
    <tr>
      <td colSpan={Math.max(cols, 1)} className="py-12">
        <div className="flex flex-col items-center gap-2 text-center text-muted-foreground">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={error ? "/mascota/triste.webp" : "/mascota/pensativo.webp"}
            alt=""
            className="an-float h-28 w-28 object-contain"
          />
          <p className="text-sm font-medium text-foreground">
            {error ? "No se pudo cargar el reporte" : "No hay movimientos en este período"}
          </p>
          <p className="text-xs">
            {error ? "Revisa tu conexión e inténtalo de nuevo." : "Prueba con otro rango de meses o ajusta la búsqueda."}
          </p>
          {error && onRetry && (
            <button onClick={onRetry} className="mt-1 text-xs font-semibold text-primary hover:underline">
              Reintentar
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}
